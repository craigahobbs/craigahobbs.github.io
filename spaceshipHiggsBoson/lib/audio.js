// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The application's audio output - one audio context that the score, the voices, and the sound effects play in - and
 * the sound effects.
 *
 * A sound effect is layers of sound that play together - each a source (an oscillator's tone, or noise), its pitch
 * and its filter swept, shaped by an envelope (an attack, a hold, and a release), wobbled (a tremolo, a vibrato, or
 * a moving filter), and hit once or repeated, with random variation (a clatter, a crackle, an alarm). A sustained
 * layer holds, or repeats, for as long as its sound cue lasts (an engine, a hum, the rain). The
 * [stock sound effects]{@link module:lib/audio.soundEffects} are made of them, and so are a film's own.
 *
 * @module lib/audio
 */


/** The audio context's sample rate - the score's (picosong's) */
export const sampleRate = 44100;


// The music's volume under the dialogue, and how quickly it changes (a time constant, in seconds)
const duckVolume = 0.45;
const duckSeconds = 0.15;


// How quickly the volume changes (a time constant, in seconds) - quickly, but without a click
const volumeSeconds = 0.02;


// The voices' gain - speech is quieter than music, so it's made louder, and limited so that its peaks don't clip
const voiceGain = 2;
const voiceLimit = -3;


// The radio's band, in hertz - a voice heard over the radio is thin
const radioLow = 400;
const radioHigh = 3000;


/**
 * The audio output - its audio context is created when it's first started (at a click, so that the browser lets the
 * audio start). Its sound is media, like a video's, so that a phone's silent switch doesn't mute it.
 *
 * @property {?AudioContext} context - The audio context - null until the output is started
 * @property {number} volume - The volume (0 to 1)
 * @property {?GainNode} main - The node that the buses mix into - its gain is the volume
 * @property {?GainNode} music - The node that the score plays into - it's quieter under the dialogue
 * @property {?GainNode} voice - The node that the voices play into - louder, and limited
 * @property {?BiquadFilterNode} radio - The node that the voices heard over the radio play into - band-limited, into
 *     the voices' node
 * @property {?GainNode} effects - The node that the sound effects play into
 */
export class Output {
    /**
     * Create an audio output
     *
     * @param {Window} window - The window - its AudioContext class, and its navigator's audio session
     */
    constructor(window) {
        this.window = window;
        this.context = null;
        this.volume = 1;
        this.main = null;
        this.music = null;
        this.voice = null;
        this.radio = null;
        this.effects = null;
        this.noise = null;
        this.isDucked = false;
        this.sources = new Set();
    }

    /**
     * Start the output - create its audio context, or resume it
     */
    start() {
        if (this.context === null) {
            // A phone's silent switch mutes a page's "ambient" sound - the film's is "playback", like a video's
            const audioSession = this.window.navigator?.audioSession ?? null;
            if (audioSession !== null) {
                audioSession.type = 'playback';
            }

            // The buses, mixed into the main gain
            const context = new this.window.AudioContext({'latencyHint': 'playback', sampleRate});
            const main = context.createGain();
            main.gain.value = this.volume;
            main.connect(context.destination);
            this.main = main;
            this.music = context.createGain();
            this.music.gain.value = this.isDucked ? duckVolume : 1;
            this.music.connect(main);
            this.voice = context.createGain();
            this.voice.gain.value = voiceGain;
            const limiter = context.createDynamicsCompressor();
            limiter.threshold.value = voiceLimit;
            limiter.knee.value = 0;
            limiter.ratio.value = 20;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.1;
            this.voice.connect(limiter);
            limiter.connect(main);
            this.radio = context.createBiquadFilter();
            this.radio.type = 'highpass';
            this.radio.frequency.value = radioLow;
            const radioBand = context.createBiquadFilter();
            radioBand.type = 'lowpass';
            radioBand.frequency.value = radioHigh;
            this.radio.connect(radioBand).connect(this.voice);
            this.effects = context.createGain();
            this.effects.connect(main);
            this.context = context;
        }
        this.context.resume().catch(() => null);
    }

    /**
     * Is the output's audio context running?
     *
     * @type {boolean}
     */
    get running() {
        return this.context !== null && this.context.state === 'running';
    }

    /**
     * The audio context's time, in seconds
     *
     * @type {number}
     */
    get time() {
        return this.context.currentTime;
    }

    /**
     * Set the volume
     *
     * @param {number} volume - The volume (0 to 1)
     */
    setVolume(volume) {
        this.volume = volume;
        if (this.context !== null) {
            this.main.gain.setTargetAtTime(volume, this.context.currentTime, volumeSeconds);
        }
    }

    /**
     * Play the music under the dialogue, or as loud as it is
     *
     * @param {boolean} isDucked - If true, the music plays under the dialogue
     */
    duck(isDucked) {
        if (isDucked !== this.isDucked) {
            this.isDucked = isDucked;
            if (this.context !== null) {
                this.music.gain.setTargetAtTime(isDucked ? duckVolume : 1, this.context.currentTime, duckSeconds);
            }
        }
    }

    /**
     * Play a sound effect - its layers' hits, each a source of sound (an oscillator or noise), filtered, shaped by its
     * envelope, and wobbled, into the sound's volume and place
     *
     * @param {Object} effect - The sound effect (the cinema model's CinemaEffect)
     * @param {number} when - The audio context's time at which to play it
     * @param {Object} [options] - The options
     * @param {?number} [options.duration] - The sound's duration, in seconds - its sustained layers hold, or repeat, for
     *     it (null for the effect's own length)
     * @param {number} [options.volume] - The sound's volume, 0 to 1
     * @param {number} [options.pan] - The sound's place, from the left (-1) to the right (1)
     * @param {number} [options.offset] - The time into the sound to play it from, in seconds - a sound resumed mid-way
     */
    playEffect(effect, when, {duration = null, volume = 1, pan = 0, offset = 0} = {}) {
        if (this.context === null) {
            return;
        }
        const {context} = this;
        const begin = Math.max(when, context.currentTime);
        const soundStart = begin - offset;

        // The sound's volume and place
        const output = context.createGain();
        output.gain.value = volume;
        if (pan === 0) {
            output.connect(this.effects);
        } else {
            const panner = context.createStereoPanner();
            panner.pan.value = pan;
            output.connect(panner).connect(this.effects);
        }

        for (const hit of effectHits(effect, duration)) {
            // A hit that began before the sound did is skipped if it's over, or fading - one that's holding fades in
            const {layer} = hit;
            const start = soundStart + hit.start;
            const holdEnd = start + hit.attack + hit.hold;
            const end = holdEnd + hit.release;
            if (start < begin && holdEnd <= begin) {
                continue;
            }
            const hitStart = Math.max(start, begin);

            // An exponential sweep from one value to another over the hit - from the value at the hit's start
            const sweep = (param, from, to) => {
                const fraction = (hitStart - start) / (end - start);
                param.setValueAtTime(hit.pitch * from * (to / from) ** fraction, hitStart);
                if (to !== from) {
                    param.exponentialRampToValueAtTime(hit.pitch * to, end);
                }
            };

            // The source - noise, or an oscillator's tone
            let source;
            let pitchParam;
            let pitchBase;
            if (layer.source === 'noise') {
                source = context.createBufferSource();
                source.buffer = this.noiseBuffer();
                source.loop = true;
                pitchParam = source.playbackRate;
                pitchBase = 1;
            } else {
                const frequency = layer.frequency ?? 440;
                source = context.createOscillator();
                source.type = layer.source;
                sweep(source.frequency, frequency, layer.frequencyEnd ?? frequency);
                pitchParam = source.frequency;
                pitchBase = hit.pitch * frequency;
            }

            // The filter
            const {filter = null, wobble = null} = layer;
            let filterNode = null;
            let tail = source;
            if (filter !== null) {
                filterNode = context.createBiquadFilter();
                filterNode.type = filter.type;
                filterNode.Q.value = filter.resonance ?? 1;
                sweep(filterNode.frequency, filter.frequency, filter.frequencyEnd ?? filter.frequency);
                tail = tail.connect(filterNode);
            }

            // The envelope - an attack from a near-silent floor (exponential ramps can't reach zero), a hold, and a
            // release to the floor
            const envelope = context.createGain();
            const attackEnd = Math.max(start + hit.attack, hitStart + effectAttack);
            envelope.gain.setValueAtTime(effectSilence, hitStart);
            envelope.gain.exponentialRampToValueAtTime(hit.volume, attackEnd);
            if (holdEnd > attackEnd) {
                envelope.gain.setValueAtTime(hit.volume, holdEnd);
            }
            envelope.gain.exponentialRampToValueAtTime(effectSilence, end);
            tail = tail.connect(envelope);

            // The wobble - a low-frequency oscillator that moves the volume, the pitch, or the filter's frequency
            if (wobble !== null) {
                const oscillator = context.createOscillator();
                oscillator.frequency.value = wobble.rate;
                const depth = context.createGain();
                oscillator.connect(depth);
                if (wobble.target === 'volume') {
                    const tremolo = context.createGain();
                    tremolo.gain.value = 1 - wobble.depth / 2;
                    depth.gain.value = wobble.depth / 2;
                    depth.connect(tremolo.gain);
                    tail = tail.connect(tremolo);
                } else if (wobble.target === 'pitch') {
                    depth.gain.value = wobble.depth * pitchBase;
                    depth.connect(pitchParam);
                } else if (filterNode !== null) {
                    depth.gain.value = wobble.depth * hit.pitch * filter.frequency;
                    depth.connect(filterNode.frequency);
                }
                this.startSource(oscillator, hitStart, end);
            }
            tail.connect(output);
            this.startSource(source, hitStart, end);
        }
    }

    // Start a source, and stop it - it's forgotten when it ends
    startSource(source, start, stop) {
        source.onended = () => this.sources.delete(source);
        source.start(start);
        source.stop(stop);
        this.sources.add(source);
    }

    /**
     * Stop the sound effects that are playing or scheduled
     */
    stopEffects() {
        for (const source of this.sources) {
            source.onended = null;
            source.stop();
        }
        this.sources.clear();
    }

    // The white noise buffer - a few seconds of it, so that a held noise's loop isn't heard, made once (a linear
    // congruential generator makes it repeatable)
    noiseBuffer() {
        if (this.noise === null) {
            const length = noiseSeconds * sampleRate;
            this.noise = this.context.createBuffer(1, length, sampleRate);
            const samples = new Float32Array(length);
            let state = 1;
            for (let ixSample = 0; ixSample < length; ixSample++) {
                state = (state * 1103515245 + 12345) % 2147483648;
                samples[ixSample] = state / 1073741824 - 1;
            }
            this.noise.copyToChannel(samples, 0);
        }
        return this.noise;
    }
}


// The sound effects' envelope - a near-silent floor and the shortest attack (seconds) - and the noise's length
const effectSilence = 0.0001;
const effectAttack = 0.005;
const noiseSeconds = 3;


/**
 * A sound effect's hits - when each of its layers sounds, in layer order. A layer sounds once, or it repeats; a
 * sustained layer holds, or repeats, for the sound's duration. A repeating layer's hits vary randomly, but the same
 * each time (a Park-Miller generator, seeded by the layer's index, makes them repeatable).
 *
 * @param {Object} effect - The sound effect (the cinema model's CinemaEffect)
 * @param {?number} duration - The sound's duration, in seconds (null for the effect's own length)
 * @returns {Object[]} The hits - each its "layer", its "start" (seconds after the sound's start), its envelope's
 *     "attack", "hold", and "release" (seconds), its "volume", and its "pitch" (a scale of its layer's frequencies)
 */
export function effectHits(effect, duration) {
    const hits = [];
    effect.layers.forEach((layer, ixLayer) => {
        const {delay = 0, attack = 0, release, repeat = null} = layer;
        const sustained = duration !== null && (layer.sustain ?? false);
        const hold = sustained && repeat === null ? Math.max(0, duration - delay - attack - release) : layer.hold ?? 0;
        const {count = 1, interval = 0, jitter = 0, vary = 0} = repeat ?? {};
        const hitCount = sustained && repeat !== null
            ? Math.max(1, Math.floor((duration - delay - attack - hold - release) / interval) + 1)
            : count;
        let state = 12345 * (ixLayer + 1);
        const random = () => {
            state = (state * 16807) % 2147483647;
            return state / 2147483647;
        };
        for (let ixHit = 0; ixHit < hitCount; ixHit++) {
            const start = Math.max(0, delay + interval * (ixHit + jitter * (random() - 0.5)));
            const pitch = 1 + vary * (random() - 0.5);
            hits.push({layer, start, attack, hold, release, 'volume': layer.volume * (1 - vary * random()), pitch});
        }
    });
    return hits;
}


/**
 * The stock sound effects (the cinema model's CinemaEffect), by name - signals, impacts, air and motion, machines,
 * and weather and fire. A film's own sound effects add to them.
 *
 * @type {Object}
 */
export const soundEffects = {
    // Signals
    'beep': {'layers': [{'source': 'sine', 'frequency': 880, 'volume': 0.3, 'release': 0.175}]},
    'blip': {'layers': [{'source': 'square', 'frequency': 1000, 'volume': 0.25, 'release': 0.035}]},
    'click': {'layers': [{'source': 'square', 'frequency': 1200, 'volume': 0.2, 'release': 0.035}]},
    'chime': {'layers': [
        {'source': 'sine', 'frequency': 1320, 'volume': 0.3, 'release': 1.6},
        {'source': 'sine', 'frequency': 3430, 'volume': 0.08, 'release': 0.5}
    ]},
    'quindar': {'layers': [{'source': 'sine', 'frequency': 2525, 'volume': 0.12, 'hold': 0.25, 'release': 0.02}]},
    'static': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 1800, 'resonance': 0.8}, 'volume': 0.3, 'hold': 0.1,
            'release': 0.08
        }
    ]},
    'alarm': {'layers': [
        {
            'source': 'square', 'frequency': 660, 'filter': {'type': 'lowpass', 'frequency': 1800}, 'volume': 0.18, 'hold': 0.22,
            'release': 0.03, 'sustain': true, 'repeat': {'count': 4, 'interval': 0.5}
        },
        {
            'source': 'square', 'frequency': 880, 'filter': {'type': 'lowpass', 'frequency': 1800}, 'volume': 0.18, 'delay': 0.25,
            'hold': 0.22, 'release': 0.03, 'sustain': true, 'repeat': {'count': 4, 'interval': 0.5}
        }
    ]},
    'heartbeat': {'layers': [
        {
            'source': 'sine', 'frequency': 62, 'frequencyEnd': 40, 'volume': 0.7, 'release': 0.18, 'sustain': true,
            'repeat': {'count': 4, 'interval': 0.9}
        },
        {
            'source': 'sine', 'frequency': 55, 'frequencyEnd': 36, 'volume': 0.5, 'delay': 0.28, 'release': 0.2, 'sustain': true,
            'repeat': {'count': 4, 'interval': 0.9}
        }
    ]},

    // Impacts
    'thud': {'layers': [
        {'source': 'sine', 'frequency': 95, 'frequencyEnd': 45, 'volume': 0.8, 'release': 0.35},
        {'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 350}, 'volume': 0.5, 'release': 0.12}
    ]},
    'clank': {'layers': [
        {'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 1200}, 'volume': 0.5, 'release': 0.08},
        {'source': 'sine', 'frequency': 187, 'volume': 0.45, 'release': 0.7},
        {'source': 'sine', 'frequency': 513, 'volume': 0.3, 'release': 0.45},
        {'source': 'sine', 'frequency': 1093, 'volume': 0.18, 'release': 0.3},
        {'source': 'sine', 'frequency': 1871, 'volume': 0.1, 'release': 0.2}
    ]},
    'clatter': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 2400, 'resonance': 3}, 'volume': 0.5, 'release': 0.05,
            'repeat': {'count': 14, 'interval': 0.07, 'jitter': 0.9, 'vary': 0.6}
        },
        {
            'source': 'triangle', 'frequency': 1650, 'volume': 0.15, 'release': 0.12,
            'repeat': {'count': 9, 'interval': 0.1, 'jitter': 0.9, 'vary': 0.5}
        },
        {
            'source': 'sine', 'frequency': 140, 'frequencyEnd': 70, 'volume': 0.4, 'release': 0.15,
            'repeat': {'count': 3, 'interval': 0.3, 'jitter': 0.5, 'vary': 0.3}
        }
    ]},
    'shatter': {'layers': [
        {'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 3500}, 'volume': 0.45, 'release': 0.5},
        {
            'source': 'sine', 'frequency': 4200, 'volume': 0.12, 'release': 0.09,
            'repeat': {'count': 12, 'interval': 0.045, 'jitter': 1, 'vary': 0.6}
        },
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 6000, 'resonance': 4}, 'volume': 0.25, 'delay': 0.05,
            'release': 0.04, 'repeat': {'count': 10, 'interval': 0.06, 'jitter': 1, 'vary': 0.5}
        }
    ]},
    'explosion': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 1600, 'frequencyEnd': 90}, 'volume': 0.9, 'attack': 0.01,
            'release': 2.4
        },
        {'source': 'sine', 'frequency': 72, 'frequencyEnd': 28, 'volume': 0.8, 'release': 1},
        {
            'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 2200}, 'volume': 0.22, 'delay': 0.12, 'release': 0.05,
            'repeat': {'count': 18, 'interval': 0.09, 'jitter': 0.8, 'vary': 0.7}
        }
    ]},

    // Air and motion
    'whoosh': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 350, 'frequencyEnd': 2400, 'resonance': 1.5}, 'volume': 0.45,
            'attack': 0.35, 'release': 0.55
        }
    ]},
    'hiss': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 3800}, 'volume': 0.25, 'attack': 0.04, 'hold': 0.6,
            'release': 0.35, 'sustain': true
        }
    ]},
    'wind': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 500, 'resonance': 1.2}, 'volume': 0.4, 'attack': 1.5,
            'hold': 3, 'release': 2, 'sustain': true, 'wobble': {'target': 'filter', 'rate': 0.15, 'depth': 0.6}
        },
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 1400, 'resonance': 3}, 'volume': 0.12, 'attack': 2,
            'hold': 2.5, 'release': 2, 'sustain': true, 'wobble': {'target': 'volume', 'rate': 0.23, 'depth': 0.8}
        }
    ]},

    // Machines
    'hum': {'layers': [
        {'source': 'sine', 'frequency': 60, 'volume': 0.25, 'attack': 0.3, 'hold': 2, 'release': 0.5, 'sustain': true},
        {'source': 'sine', 'frequency': 120, 'volume': 0.12, 'attack': 0.3, 'hold': 2, 'release': 0.5, 'sustain': true},
        {
            'source': 'sawtooth', 'frequency': 180, 'filter': {'type': 'lowpass', 'frequency': 500}, 'volume': 0.05, 'attack': 0.3,
            'hold': 2, 'release': 0.5, 'sustain': true
        }
    ]},
    'rumble': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 120}, 'volume': 0.6, 'attack': 0.8, 'hold': 2, 'release': 1.2,
            'sustain': true, 'wobble': {'target': 'volume', 'rate': 2.5, 'depth': 0.3}
        },
        {'source': 'sine', 'frequency': 41, 'volume': 0.3, 'attack': 0.8, 'hold': 2, 'release': 1.2, 'sustain': true}
    ]},
    'servo': {'layers': [
        {
            'source': 'sawtooth', 'frequency': 180, 'frequencyEnd': 420, 'filter': {'type': 'lowpass', 'frequency': 1200}, 'volume': 0.12,
            'attack': 0.05, 'hold': 0.5, 'release': 0.15, 'sustain': true
        },
        {
            'source': 'square', 'frequency': 90, 'frequencyEnd': 210, 'filter': {'type': 'lowpass', 'frequency': 600}, 'volume': 0.06,
            'attack': 0.05, 'hold': 0.5, 'release': 0.15, 'sustain': true
        }
    ]},
    'creak': {'layers': [
        {
            'source': 'sawtooth', 'frequency': 58, 'frequencyEnd': 44, 'filter': {'type': 'bandpass', 'frequency': 700, 'resonance': 6},
            'volume': 0.4, 'attack': 0.3, 'hold': 0.9, 'release': 0.5, 'wobble': {'target': 'filter', 'rate': 3, 'depth': 0.4}
        },
        {
            'source': 'sawtooth', 'frequency': 87, 'frequencyEnd': 70, 'filter': {'type': 'bandpass', 'frequency': 1300, 'resonance': 8},
            'volume': 0.15, 'delay': 0.2, 'attack': 0.3, 'hold': 0.6, 'release': 0.4,
            'wobble': {'target': 'pitch', 'rate': 5, 'depth': 0.05}
        }
    ]},
    'powerUp': {'layers': [
        {
            'source': 'sawtooth', 'frequency': 70, 'frequencyEnd': 560,
            'filter': {'type': 'lowpass', 'frequency': 300, 'frequencyEnd': 3200},
            'volume': 0.16, 'attack': 0.3, 'hold': 1.2, 'release': 0.6
        },
        {'source': 'sine', 'frequency': 35, 'frequencyEnd': 70, 'volume': 0.35, 'attack': 0.3, 'hold': 1.2, 'release': 0.8}
    ]},
    'powerDown': {'layers': [
        {
            'source': 'sawtooth', 'frequency': 560, 'frequencyEnd': 50,
            'filter': {'type': 'lowpass', 'frequency': 3200, 'frequencyEnd': 200},
            'volume': 0.16, 'hold': 0.4, 'release': 1.8
        },
        {'source': 'sine', 'frequency': 70, 'frequencyEnd': 30, 'volume': 0.35, 'hold': 0.4, 'release': 1.8}
    ]},

    // Weather and fire
    'crackle': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 2800}, 'volume': 0.35, 'release': 0.02, 'sustain': true,
            'repeat': {'count': 24, 'interval': 0.05, 'jitter': 1, 'vary': 0.8}
        },
        {
            'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 900, 'resonance': 2}, 'volume': 0.25, 'release': 0.04,
            'sustain': true, 'repeat': {'count': 8, 'interval': 0.15, 'jitter': 1, 'vary': 0.7}
        }
    ]},
    'rain': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 1500}, 'volume': 0.2, 'attack': 1, 'hold': 3, 'release': 1.5,
            'sustain': true
        },
        {
            'source': 'sine', 'frequency': 2600, 'frequencyEnd': 1800, 'volume': 0.06, 'release': 0.03, 'sustain': true,
            'repeat': {'count': 40, 'interval': 0.12, 'jitter': 1, 'vary': 0.8}
        }
    ]},
    'thunder': {'layers': [
        {
            'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 1500}, 'volume': 0.5, 'release': 0.03,
            'repeat': {'count': 6, 'interval': 0.05, 'jitter': 1, 'vary': 0.5}
        },
        {
            'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 900, 'frequencyEnd': 60}, 'volume': 0.8, 'attack': 0.05,
            'hold': 0.3, 'release': 4
        },
        {
            'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 200}, 'volume': 0.5, 'delay': 0.6, 'attack': 0.4, 'release': 3,
            'wobble': {'target': 'volume', 'rate': 1.6, 'depth': 0.7}
        }
    ]}
};
