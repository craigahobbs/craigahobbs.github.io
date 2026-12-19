// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The cinematography library - it executes films described by the cinema model.
 *
 * A film is a sequence of scenes, each one continuous action at one location, covered by shots. A shot frames the
 * action on a set with a camera move - a static setup, a dolly, an orbit, or a track - eased in and out, and with
 * optional fades in from and out to black. The scene's cast is blocked on each set - on a mark, along a path of
 * marks, or in orbit - and plays beats, named moments of behavior that the film's actor renderers act on. The script
 * is the dialogue (the talk track - each speaker is voiced by a voice actor, and a line may have an emotion), the
 * on-screen titles, the sound cues, and the music cues (the score).
 *
 * [cinemaReel]{@link module:lib/cinema.cinemaReel} validates a film model and lays out its timeline.
 * [cinemaFrame]{@link module:lib/cinema.cinemaFrame} describes the frame at a time - the scene, the shot, the camera,
 * the actors, the fade, the titles, and the dialogue - for the film's renderer to draw, and
 * [cinemaOverlay]{@link module:lib/cinema.cinemaOverlay} draws the frame's letterbox, fade, titles, and closed
 * captions. [cinemaLines]{@link module:lib/cinema.cinemaLines}, [cinemaSounds]{@link module:lib/cinema.cinemaSounds},
 * and [cinemaMusic]{@link module:lib/cinema.cinemaMusic} list the dialogue, the sound cues, and the music cues that
 * begin between two times, for the film's player to play. The library knows nothing about drawing sets and actors - it
 * describes what the camera sees, and the film draws it.
 *
 * @module lib/cinema
 */

import {deg, vecAdd, vecDirection, vecLength, vecLerp, vecScale, vecSub} from './math3d.js';
import {schemaParse, schemaValidate} from 'bare-script/lib/include.js';
import {rotateX} from './scene.js';


/**
 * The cinema model's types (Schema Markdown)
 *
 * @type {Object}
 */
export const cinemaTypes = schemaParse(`\
# A film - a sequence of scenes
struct CinemaFilm

    # The film's title
    string title

    # The film's scenes, in order
    CinemaScene[len > 0] scenes

    # The film's voice casting - each speaker's voice
    optional CinemaVoice{} voices

    # The film's own sound effects, by name - they add to the player's stock sound effects
    optional CinemaEffect{} effects


# A scene - continuous action at one location, covered by one or more shots
struct CinemaScene

    # The scene's name
    string name

    # The scene's chapter title
    string title

    # If false, the scene opens without a chapter title card (the default is true)
    optional bool chapterCard

    # The scene's shots, in order
    CinemaShot[len > 0] shots

    # The scene's cast and their blocking on each set
    optional CinemaActor[] cast

    # The scene's dialogue - the talk track
    optional CinemaLine[] dialogue

    # The scene's on-screen titles
    optional CinemaTitle[] titles

    # The scene's sound cues
    optional CinemaSound[] sounds

    # The scene's music cues - the score
    optional CinemaMusic[] music


# A shot - one continuous camera take
struct CinemaShot

    # The shot's duration, in seconds
    float(> 0) duration

    # The shot's framing
    CinemaFraming framing

    # The set the shot is filmed on - the film's renderer builds it
    string set

    # The set's lighting setup - the set defines its setups
    optional string lighting

    # The camera and its move
    CinemaCamera camera

    # The fade in from black at the start of the shot, in seconds (the default is a cut)
    optional float(> 0) fadeIn

    # The fade out to black at the end of the shot, in seconds (the default is a cut)
    optional float(> 0) fadeOut


# A shot framing
enum CinemaFraming

    # A wide shot that introduces the location
    establishing

    # The subject in full, in its surroundings
    wide

    # The subject from a middle distance
    medium

    # The subject fills the frame
    closeUp

    # Past a foreground subject to what it faces
    overTheShoulder

    # A detail of the action
    insert


# A camera and its move over the shot
struct CinemaCamera

    # The camera move
    CinemaMove move

    # The move's ease curve (the default is ease-in-out)
    optional CinemaEase ease

    # The lens's zoom factor (the default is 1)
    optional float(> 0) lens

    # Static and dolly - the eye and target positions (at the start of a dolly)
    optional CinemaVector eye
    optional CinemaVector target

    # Dolly - the eye and target positions at the end of the move
    optional CinemaVector eyeEnd
    optional CinemaVector targetEnd

    # Orbit and track - the actor the camera orbits or tracks
    optional string subject

    # Orbit - the orbit's center (if there's no subject), radius, and height, and the start and end angles
    # (degrees, counterclockwise from +x seen from above)
    optional CinemaVector center
    optional float(> 0) radius
    optional float height
    optional float angle
    optional float angleEnd

    # Track - the eye's offset from the subject at the start and end of the move
    optional CinemaVector offset
    optional CinemaVector offsetEnd

    # Orbit and track - the target's offset from the center or subject
    optional CinemaVector targetOffset


# A camera move
enum CinemaMove

    # The camera holds still
    static

    # The camera travels from one eye position and target to another
    dolly

    # The camera arcs around a subject
    orbit

    # The camera follows a moving subject
    track


# An ease curve
enum CinemaEase
    linear
    easeIn
    easeOut
    easeInOut


# An actor in a scene - the film's actor renderer draws it
struct CinemaActor

    # The actor's name
    string name

    # The set this blocking is for (the default is every set)
    optional string set

    # The actor's blocking - where it is and where it faces
    CinemaBlocking blocking

    # The actor's size on the set (the default is 1)
    optional float(> 0) scale

    # The actor's on-screen label
    optional string label

    # The actor's beats - named moments of behavior
    optional CinemaBeat[] beats


# An actor's blocking
struct CinemaBlocking

    # The blocking type
    CinemaBlockingType type

    # Mark - the actor's position and facing direction (the defaults are the origin and +x)
    optional CinemaVector position
    optional CinemaVector facing

    # Path - the actor's marks, in time order - the actor faces its direction of travel, unless its facing is given
    # (a loaf lowered onto a table stays level). A path is straight from mark to mark, unless it's smooth: a curve
    # through its marks, without a corner, that eases into and out of its holds.
    optional CinemaMark[len > 1] marks
    optional bool smooth

    # Orbit - the orbit's center, radius, period (seconds), starting angle (degrees), and inclination about the
    # x-axis (degrees) - the actor faces its direction of travel
    optional CinemaVector center
    optional float(> 0) radius
    optional float(> 0) period
    optional float phase
    optional float inclination


# A blocking type
enum CinemaBlockingType

    # The actor stands on a mark
    mark

    # The actor moves along a path of marks
    path

    # The actor circles a center
    orbit


# A mark on an actor path
struct CinemaMark

    # The scene time the actor reaches the mark, in seconds
    float(>= 0) at

    # The mark's position
    CinemaVector position


# An actor's beat - a named moment of behavior
struct CinemaBeat

    # The beat's scene time, in seconds
    float(>= 0) at

    # The beat's name - the film's actor renderer acts on it
    string name


# A line of dialogue - said aloud by its speaker's voice actor, or shown as a closed caption
struct CinemaLine

    # The line's scene time and duration, in seconds
    float(>= 0) at
    float(> 0) duration

    # The speaker
    string speaker

    # The line's text - "{name}" placeholders are filled from the film's variables
    string text

    # The emotion the line is said with (the default is the speaker's voice's emotion)
    optional CinemaEmotion emotion


# A speaker's voice
struct CinemaVoice

    # The voice actor
    CinemaVoiceActor actor

    # The emotion the speaker's lines are said with (the default is neutral)
    optional CinemaEmotion emotion

    # The voice actor's speaking rate (the default is 1)
    optional float(>= 0.5, <= 2) rate

    # If true, the speaker is heard over the radio (the default is false)
    optional bool radio


# A voice actor - a PicoVox voice
enum CinemaVoiceActor
    male
    female
    sarah
    helen
    amy
    kate
    grace
    james
    robert
    michael
    david
    thomas


# An emotion (or a manner of speaking) - a PicoVox speaking style
enum CinemaEmotion
    neutral
    angry
    happy
    sad
    fearful
    disgusted
    whisper
    soft
    shouting
    dialogue
    exclaim


# An on-screen title
struct CinemaTitle

    # The title's scene time and duration, in seconds
    float(>= 0) at
    float(> 0) duration

    # The title's style
    CinemaTitleStyle style

    # The title's text - "{name}" placeholders are filled from the film's variables
    string text

    # If true, the title holds to the end of the scene rather than fading out
    optional bool hold


# A title style
enum CinemaTitleStyle

    # The film's main title
    main

    # A subtitle beneath the main title
    subtitle

    # A credit beneath the subtitle
    credit

    # End credits, rolling up the frame over the title's duration - each line of the text is a heading, a credit (its
    # role and its name, separated by " | "), or blank
    roll

    # A time card - when the shot takes place (e.g., "Month 2"), at the picture's top left
    time

    # A lower third - who or what is on screen (a music video's song, or a speaker's name and role), at the picture's
    # bottom left - each line of the text is a line, and the first is the name
    lowerThird


# A sound cue
struct CinemaSound

    # The cue's scene time, in seconds
    float(>= 0) at

    # The sound effect's name
    string sound

    # The sound's duration, in seconds - the effect's sustained layers hold, or repeat, for it (the default is the
    # effect's own length)
    optional float(> 0) duration

    # The sound's volume, 0 to 1 (the default is 1)
    optional float(> 0, <= 1) volume

    # The sound's place, from the left (-1) to the right (1) (the default is 0, the center)
    optional float(>= -1, <= 1) pan


# A sound effect - layers of sound that play together
struct CinemaEffect

    # The effect's layers
    CinemaEffectLayer[len > 0] layers


# A sound effect's layer - a source of sound, filtered, shaped by its envelope, wobbled, and repeated
struct CinemaEffectLayer

    # The layer's source of sound
    CinemaEffectSource source

    # The layer's volume, 0 to 1
    float(> 0, <= 1) volume

    # An oscillator's pitch, in hertz (the default is 440)
    optional float(> 0) frequency

    # An oscillator's pitch at the end of the layer - a sweep (the default is a steady pitch)
    optional float(> 0) frequencyEnd

    # The layer's filter
    optional CinemaEffectFilter filter

    # The time from the effect's start to the layer's, in seconds (the default is 0)
    optional float(>= 0) delay

    # The envelope's attack - the time to rise to the layer's volume, in seconds (the default is 0 - a click-free
    # instant)
    optional float(>= 0) attack

    # The envelope's hold - the time at the layer's volume, in seconds (the default is 0)
    optional float(>= 0) hold

    # The envelope's release - the time to fade to silence, in seconds
    float(> 0) release

    # If true, the layer holds, or repeats, for the sound cue's duration (the default is false)
    optional bool sustain

    # The layer's wobble - a slow oscillation of its volume, its pitch, or its filter
    optional CinemaEffectWobble wobble

    # The layer's repeats - the layer is hit again and again
    optional CinemaEffectRepeat repeat


# A sound effect's source of sound
enum CinemaEffectSource

    # An oscillator's tone - pure
    sine

    # An oscillator's tone - hollow
    square

    # An oscillator's tone - buzzing
    sawtooth

    # An oscillator's tone - soft
    triangle

    # White noise - shape it with a filter
    noise


# A sound effect layer's filter
struct CinemaEffectFilter

    # The filter's type
    CinemaEffectFilterType type

    # The filter's frequency, in hertz
    float(> 0) frequency

    # The filter's frequency at the end of the layer - a sweep (the default is a steady frequency)
    optional float(> 0) frequencyEnd

    # The filter's resonance - its Q (the default is 1)
    optional float(> 0) resonance


# A filter's type
enum CinemaEffectFilterType

    # Passes the frequencies below the filter's - a muffled sound
    lowpass

    # Passes the frequencies above the filter's - a thin sound
    highpass

    # Passes the frequencies near the filter's - a pitched noise
    bandpass


# A wobble - a slow oscillation of a layer's volume (a tremolo), its pitch (a vibrato), or its filter's frequency
struct CinemaEffectWobble

    # What the wobble moves - the filter's frequency, for a layer with a filter
    CinemaEffectWobbleTarget target

    # The wobble's rate, in hertz
    float(> 0) rate

    # The wobble's depth - a fraction of the volume, the pitch, or the filter's frequency
    float(> 0, <= 1) depth


# What a wobble moves
enum CinemaEffectWobbleTarget
    volume
    pitch
    filter


# A layer's repeats - a clatter, a crackle, or an alarm
struct CinemaEffectRepeat

    # The number of hits (a sustained layer repeats for the sound cue's duration)
    int(>= 1) count

    # The time between hits, in seconds
    float(> 0) interval

    # The random variation of the time between hits, a fraction of the interval (the default is 0)
    optional float(>= 0, <= 1) jitter

    # The random variation of each hit's pitch and volume, a fraction (the default is 0)
    optional float(>= 0, <= 1) vary


# A music cue - a piece of the film's score, which plays from its scene time until it ends or the next cue starts
struct CinemaMusic

    # The cue's scene time, in seconds
    float(>= 0) at

    # The cue's name - the film's score has its music
    string cue


# A point or direction
typedef float[len == 3] CinemaVector
`);


/** The chapter title card's duration, in seconds */
export const cinemaChapterSeconds = 3.5;


/**
 * A reel - a validated film model and its timeline
 *
 * @typedef {Object} Reel
 * @property {Object} film - The film model
 * @property {number} duration - The film's running time, in seconds
 * @property {Object[]} scenes - The scenes' timeline - each its "start" and "duration" (seconds), and its shots'
 *     start times ("shotStarts")
 */


/**
 * Validate a film model and lay out its timeline
 *
 * @param {Object} film - The film model
 * @returns {module:lib/cinema~Reel}
 * @throws {SchemaValidationError} The film model isn't valid
 */
export function cinemaReel(film) {
    const filmValid = schemaValidate(cinemaTypes, 'CinemaFilm', film);
    const scenes = [];
    let time = 0;
    for (const scene of filmValid.scenes) {
        const start = time;
        const shotStarts = [];
        for (const shot of scene.shots) {
            shotStarts.push(time);
            time += shot.duration;
        }
        scenes.push({start, 'duration': time - start, shotStarts});
    }
    return {'film': filmValid, 'duration': time, scenes};
}


/**
 * The index of the scene at a time
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} time - The time, in seconds
 * @returns {number}
 */
export function cinemaSceneIndex(reel, time) {
    let index = 0;
    reel.scenes.forEach((scene, ixScene) => {
        if (time >= scene.start) {
            index = ixScene;
        }
    });
    return index;
}


/**
 * The film's cuts - the start time of each shot but the first
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @returns {number[]}
 */
export function cinemaCuts(reel) {
    return reel.scenes.flatMap((scene) => scene.shotStarts).slice(1);
}


// Each cue of a type that begins between two times - after the first, up to and including the second - as
// cueFn(cue, cueTime)'s results
function cuesBetween(reel, type, timeFrom, timeTo, cueFn) {
    const cues = [];
    reel.film.scenes.forEach((scene, ixScene) => {
        const {start} = reel.scenes[ixScene];
        for (const cue of scene[type] ?? []) {
            const cueTime = start + cue.at;
            if (cueTime > timeFrom && cueTime <= timeTo) {
                cues.push(cueFn(cue, cueTime));
            }
        }
    });
    return cues;
}


/**
 * The lines of dialogue that begin between two times - after the first, up to and including the second - for the
 * film's player to say aloud
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} timeFrom - The time from, in seconds
 * @param {number} timeTo - The time to, in seconds
 * @param {?function} variablesFn - The variables function, which fills the lines' placeholders (as in
 *     [cinemaFrame]{@link module:lib/cinema.cinemaFrame})
 * @returns {Object[]} The lines - each its "time" and "duration" (seconds), its "speaker", its "text", its voice
 *     "actor" (null if the film doesn't cast the speaker's voice), its "emotion", its speaking "rate", and "radio" (true
 *     if it's heard over the radio)
 */
export function cinemaLines(reel, timeFrom, timeTo, variablesFn) {
    const voices = reel.film.voices ?? {};
    return cuesBetween(reel, 'dialogue', timeFrom, timeTo, (line, time) => {
        const voice = voices[line.speaker] ?? {};
        return {
            time,
            'duration': line.duration,
            'speaker': line.speaker,
            'text': cinemaFill(line.text, cinemaFrame(reel, time, variablesFn), variablesFn),
            'actor': voice.actor ?? null,
            'emotion': line.emotion ?? voice.emotion ?? 'neutral',
            'rate': voice.rate ?? 1,
            'radio': voice.radio ?? false
        };
    });
}


/**
 * The sound cues that begin between two times - after the first, up to and including the second
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} timeFrom - The time from, in seconds
 * @param {number} timeTo - The time to, in seconds
 * @returns {Object[]} The sound cues - each its "time", its "sound", its "duration" (null for the sound effect's own),
 *     its "volume", and its "pan"
 */
export function cinemaSounds(reel, timeFrom, timeTo) {
    return cuesBetween(reel, 'sounds', timeFrom, timeTo, (cue, time) => ({
        time, 'sound': cue.sound, 'duration': cue.duration ?? null, 'volume': cue.volume ?? 1, 'pan': cue.pan ?? 0
    }));
}


/**
 * The music cues that begin between two times - after the first, up to and including the second
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} timeFrom - The time from, in seconds
 * @param {number} timeTo - The time to, in seconds
 * @returns {Object[]} The music cues - each its "time" and its "cue"
 */
export function cinemaMusic(reel, timeFrom, timeTo) {
    return cuesBetween(reel, 'music', timeFrom, timeTo, (cue, time) => ({time, 'cue': cue.cue}));
}


/**
 * The music cue that's playing at a time - the last one to begin at or before it
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} time - The time, in seconds
 * @returns {?Object} The music cue - its "time" and its "cue" - or null if none has begun
 */
export function cinemaMusicAt(reel, time) {
    const cues = cinemaMusic(reel, -1, time);
    return cues.length ? cues[cues.length - 1] : null;
}


/**
 * The film time of the start of the next (direction > 0) or previous chapter (a scene) - previous goes to the start of
 * the scene, or to the previous scene when near its start; next goes to the next scene, or to the end
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} time - The film time, in seconds
 * @param {number} direction - The direction - -1 or 1
 * @returns {number}
 */
export function cinemaChapterTime(reel, time, direction) {
    let index = cinemaSceneIndex(reel, time);
    if (direction < 0) {
        index = time - reel.scenes[index].start < 2 && index > 0 ? index - 1 : index;
        return reel.scenes[index].start;
    }
    return index < reel.scenes.length - 1 ? reel.scenes[index + 1].start : reel.duration;
}


/**
 * Format a film time as minutes and seconds (e.g. "2:05")
 *
 * @param {number} seconds - The time, in seconds
 * @returns {string}
 */
export function cinemaTimeText(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
}


/**
 * A voice actor's name - PicoVox's "male" and "female" voices are John and Mary, and a speaker without a voice actor
 * has the default voice, John's
 *
 * @param {?string} actor - The voice actor, or null for the default voice
 * @returns {string}
 */
export function cinemaVoiceActorName(actor) {
    const voice = actor ?? 'male';
    if (voice === 'male') {
        return 'John';
    } else if (voice === 'female') {
        return 'Mary';
    }
    return voice[0].toUpperCase() + voice.slice(1);
}


/**
 * A frame - what the camera sees at a time
 *
 * @typedef {Object} Frame
 * @property {number} time - The film time, in seconds
 * @property {number} sceneIndex - The scene's index
 * @property {string} scene - The scene's name
 * @property {string} sceneTitle - The scene's chapter title
 * @property {number} sceneTime - The time since the scene began, in seconds
 * @property {number} sceneDuration - The scene's duration, in seconds
 * @property {number} shotIndex - The shot's index in its scene
 * @property {number} shotTime - The time since the shot began, in seconds
 * @property {string} framing - The shot's framing
 * @property {string} set - The shot's set
 * @property {?string} lighting - The set's lighting setup
 * @property {Object} camera - The camera - its "eye", "target", and "lens"
 * @property {Object} actors - The actors on the shot's set, by name - each its "position", "facing", "acceleration"
 *     (for leaning it into its turns), "scale", "label", and "beats" (the time since each beat began, by name)
 * @property {number} fade - The fade to black, 0 to 1
 * @property {Object[]} titles - The titles - each its "style", "text", "opacity", and "progress" through its duration
 *     (0 to 1), and a chapter card's "chapter"
 * @property {?Object} dialogue - The line of dialogue being said - its "speaker" and its "text" - or null if none is
 */


/**
 * Describe the frame at a time
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} timeFilm - The film time, in seconds
 * @param {?function} variablesFn - The variables function, variablesFn(frame), which returns the values of the
 *     "{name}" placeholders of the titles and the dialogue - or null for none
 * @returns {module:lib/cinema~Frame}
 */
export function cinemaFrame(reel, timeFilm, variablesFn) {
    const {film} = reel;
    const time = Math.max(0, Math.min(reel.duration, timeFilm));
    const sceneIndex = cinemaSceneIndex(reel, time);
    const sceneLayout = reel.scenes[sceneIndex];
    const scene = film.scenes[sceneIndex];
    const sceneTime = time - sceneLayout.start;

    // The shot
    let shotIndex = 0;
    sceneLayout.shotStarts.forEach((shotStart, ixShot) => {
        if (time >= shotStart) {
            shotIndex = ixShot;
        }
    });
    const shot = scene.shots[shotIndex];
    const shotTime = time - sceneLayout.shotStarts[shotIndex];
    const shotDuration = shot.duration;

    // The cast on the shot's set
    const actors = {};
    for (const actor of scene.cast ?? []) {
        if ((actor.set ?? shot.set) === shot.set) {
            const beats = {};
            for (const beat of actor.beats ?? []) {
                if (sceneTime >= beat.at) {
                    beats[beat.name] = sceneTime - beat.at;
                }
            }
            const place = cinemaBlockingAt(actor.blocking, sceneTime);
            actors[actor.name] = {
                ...place,
                'acceleration': blockingAcceleration(actor.blocking, sceneTime, place.position),
                beats,
                'scale': actor.scale ?? 1,
                'label': actor.label ?? null
            };
        }
    }

    // The fade in from or out to black
    let fade = 0;
    if ('fadeIn' in shot && shotTime < shot.fadeIn) {
        fade = 1 - shotTime / shot.fadeIn;
    }
    if ('fadeOut' in shot && shotDuration - shotTime < shot.fadeOut) {
        fade = Math.max(fade, 1 - (shotDuration - shotTime) / shot.fadeOut);
    }

    const frame = {
        time,
        sceneIndex,
        'scene': scene.name,
        'sceneTitle': scene.title,
        sceneTime,
        'sceneDuration': sceneLayout.duration,
        shotIndex,
        shotTime,
        'framing': shot.framing,
        'set': shot.set,
        'lighting': shot.lighting ?? null,
        'camera': cinemaCameraAt(shot.camera, actors, shotTime / shotDuration),
        actors,
        fade,
        'titles': [],
        'dialogue': null
    };

    // The titles - the chapter title card, then the scene's titles
    if ((scene.chapterCard ?? true) && sceneTime < cinemaChapterSeconds) {
        frame.titles.push({
            'style': 'chapter',
            'chapter': sceneIndex + 1,
            'text': scene.title,
            'opacity': cinemaFadeOpacity(sceneTime, cinemaChapterSeconds, false),
            'progress': sceneTime / cinemaChapterSeconds
        });
    }
    for (const title of scene.titles ?? []) {
        const titleTime = sceneTime - title.at;
        const hold = title.hold ?? false;
        if (titleTime >= 0 && (hold || titleTime < title.duration)) {
            frame.titles.push({
                'style': title.style,
                'text': cinemaFill(title.text, frame, variablesFn),
                'opacity': cinemaFadeOpacity(titleTime, title.duration, hold),
                'progress': Math.min(1, titleTime / title.duration)
            });
        }
    }

    // The dialogue
    for (const line of scene.dialogue ?? []) {
        const lineTime = sceneTime - line.at;
        if (lineTime >= 0 && lineTime < line.duration) {
            frame.dialogue = {'speaker': line.speaker, 'text': cinemaFill(line.text, frame, variablesFn)};
        }
    }
    return frame;
}


/**
 * The film's cast list, in order of first appearance
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @returns {Object} The "actors" (each its "name", the titles of the "scenes" it appears in, and its "beats"), and the
 *     "voices" - the speaking roles (each its "speaker", its voice "actor" - null if the film doesn't cast the
 *     speaker's voice - its count of "lines", and the titles of the "scenes" it speaks in)
 */
export function cinemaCast(reel) {
    const {film} = reel;
    const filmVoices = film.voices ?? {};
    const actors = new Map();
    const voices = new Map();
    for (const scene of film.scenes) {
        for (const actor of scene.cast ?? []) {
            if (!actors.has(actor.name)) {
                actors.set(actor.name, {'name': actor.name, 'scenes': [], 'beats': []});
            }
            const entry = actors.get(actor.name);
            addUnique(entry.scenes, scene.title);
            for (const beat of actor.beats ?? []) {
                addUnique(entry.beats, beat.name);
            }
        }
        for (const line of scene.dialogue ?? []) {
            if (!voices.has(line.speaker)) {
                const actor = filmVoices[line.speaker]?.actor ?? null;
                voices.set(line.speaker, {'speaker': line.speaker, actor, 'lines': 0, 'scenes': []});
            }
            const entry = voices.get(line.speaker);
            entry.lines += 1;
            addUnique(entry.scenes, scene.title);
        }
    }
    return {'actors': [...actors.values()], 'voices': [...voices.values()]};
}


/**
 * Add a value to an array, if it's not already in it
 *
 * @param {Array} values - The array
 * @param {*} value - The value
 */
export function addUnique(values, value) {
    if (!values.includes(value)) {
        values.push(value);
    }
}


/**
 * The film's storyboard - its scenes, each with its shots in order
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {?function} variablesFn - The variables function, which fills the dialogue's placeholders (as in
 *     [cinemaFrame]{@link module:lib/cinema.cinemaFrame})
 * @returns {Object[]} The scenes - each its "index", "name", "title", "start", "duration", and "shots". Each shot has
 *     its "index", "start" and "duration" (seconds), "framing", "set", "lighting", camera "move", "ease", and "lens",
 *     "fadeIn" and "fadeOut", and the "dialogue" (each line's "speaker", "text", and "emotion" - null if it has none),
 *     the "sounds", the "music" cues, and the actor "beats" (each its "actor" and its "beat") that fall within it.
 */
export function cinemaStoryboard(reel, variablesFn) {
    return reel.film.scenes.map((scene, ixScene) => {
        const layout = reel.scenes[ixScene];
        const sceneStart = layout.start;
        const shots = scene.shots.map((shot, ixShot) => {
            const shotStart = layout.shotStarts[ixShot] - sceneStart;
            const shotEnd = shotStart + shot.duration;
            const within = (at) => at >= shotStart && at < shotEnd;

            // The dialogue spoken during the shot, filled at its first moment in the shot
            const dialogue = (scene.dialogue ?? []).
                filter((line) => line.at < shotEnd && line.at + line.duration > shotStart).
                map((line) => {
                    const frame = cinemaFrame(reel, sceneStart + Math.max(line.at, shotStart), variablesFn);
                    return {'speaker': line.speaker, 'text': cinemaFill(line.text, frame, variablesFn), 'emotion': line.emotion ?? null};
                });

            // The sound cues, the music cues, and the beats of the cast on the shot's set during the shot
            const sounds = (scene.sounds ?? []).filter((cue) => within(cue.at)).map((cue) => cue.sound);
            const music = (scene.music ?? []).filter((cue) => within(cue.at)).map((cue) => cue.cue);
            const beats = (scene.cast ?? []).
                filter((actor) => (actor.set ?? shot.set) === shot.set).
                flatMap((actor) => (actor.beats ?? []).filter((beat) => within(beat.at)).
                    map((beat) => ({'actor': actor.name, 'beat': beat.name})));

            return {
                'index': ixShot,
                'start': sceneStart + shotStart,
                'duration': shot.duration,
                'framing': shot.framing,
                'set': shot.set,
                'lighting': shot.lighting ?? null,
                'move': shot.camera.move,
                'ease': shot.camera.ease ?? 'easeInOut',
                'lens': shot.camera.lens ?? 1,
                'fadeIn': shot.fadeIn ?? null,
                'fadeOut': shot.fadeOut ?? null,
                dialogue,
                sounds,
                music,
                beats
            };
        });
        return {'index': ixScene, 'name': scene.name, 'title': scene.title, 'start': sceneStart, 'duration': layout.duration, shots};
    });
}


/**
 * An actor's position and facing direction on its blocking at a scene time
 *
 * @param {Object} blocking - The blocking
 * @param {number} time - The scene time, in seconds
 * @returns {Object} The "position" and the "facing" direction
 */
export function cinemaBlockingAt(blocking, time) {
    if (blocking.type === 'orbit') {
        const angle = ((blocking.phase ?? 0) + 360 * time / (blocking.period ?? 60)) * deg;
        const inclination = (blocking.inclination ?? 0) * deg;
        const radius = blocking.radius ?? 1;
        const position = rotateX([radius * Math.cos(angle), 0, -radius * Math.sin(angle)], inclination);
        return {
            'position': vecAdd(blocking.center ?? [0, 0, 0], position),
            'facing': rotateX([-Math.sin(angle), 0, -Math.cos(angle)], inclination)
        };
    } else if (blocking.type === 'path') {
        const {marks} = blocking;
        if (blocking.smooth) {
            // A smooth path's actor faces along its chord from a half second before to a half second after (within the
            // path's time), so that it turns smoothly, even into and out of a hold
            const middle = Math.min(Math.max(time, marks[0].at + 0.5), marks[marks.length - 1].at - 0.5);
            return {
                'position': smoothPathPoint(marks, time),
                'facing': blocking.facing ?? vecDirection(smoothPathPoint(marks, middle - 0.5), smoothPathPoint(marks, middle + 0.5))
            };
        }
        const {ixMark, fraction} = pathSpan(marks, time);
        const [markFrom, markTo] = [marks[ixMark - 1], marks[ixMark]];
        return {
            'position': vecLerp(markFrom.position, markTo.position, fraction),
            'facing': blocking.facing ?? vecDirection(markFrom.position, markTo.position)
        };
    }
    return {'position': blocking.position ?? [0, 0, 0], 'facing': blocking.facing ?? [1, 0, 0]};
}


// A path's span at a time - the index of the mark it ends at, its duration, and the fraction of it past
function pathSpan(marks, time) {
    let ixMark = 1;
    while (ixMark < marks.length - 1 && time >= marks[ixMark].at) {
        ixMark += 1;
    }
    const span = marks[ixMark].at - marks[ixMark - 1].at;
    const fraction = span > 0 ? Math.max(0, Math.min(1, (time - marks[ixMark - 1].at) / span)) : 1;
    return {ixMark, span, fraction};
}


// A smooth path's position at a time - a cubic Hermite curve, its velocity at each mark along its neighbors' chord
function smoothPathPoint(marks, time) {
    const {ixMark, span, fraction} = pathSpan(marks, time);
    const terms = [
        marks[ixMark - 1].position, vecScale(markVelocity(marks, ixMark - 1), span),
        marks[ixMark].position, vecScale(markVelocity(marks, ixMark), span)
    ];
    const [s1, s2, s3] = [fraction, fraction ** 2, fraction ** 3];
    const weights = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s1, 3 * s2 - 2 * s3, s3 - s2];
    return terms.reduce((sum, vector, ixTerm) => vecAdd(sum, vecScale(vector, weights[ixTerm])), [0, 0, 0]);
}


// A smooth path's velocity at a mark - along its neighbors' chord, and as fast as the slower of its spans (so that the
// path doesn't overshoot a hold), or slower where the path doubles back (so that it eases through the peak of a weave);
// the first and last marks' are their spans'
function markVelocity(marks, ixMark) {
    const spanVelocity = (ixSpan) => {
        const [markFrom, markTo] = [marks[ixSpan], marks[ixSpan + 1]];
        return vecScale(vecSub(markTo.position, markFrom.position), 1 / Math.max(markTo.at - markFrom.at, 1e-6));
    };
    const before = spanVelocity(Math.max(0, ixMark - 1));
    const after = spanVelocity(Math.min(marks.length - 2, ixMark));
    const chord = vecAdd(before, after);
    const chordLength = vecLength(chord);
    return vecScale(chord, Math.min(vecLength(before), vecLength(after), chordLength) / Math.max(chordLength, 1e-9));
}


// An actor's acceleration on its blocking at a scene time - from its positions a tenth of a second before and after
function blockingAcceleration(blocking, time, position) {
    const before = cinemaBlockingAt(blocking, time - 0.1).position;
    const after = cinemaBlockingAt(blocking, time + 0.1).position;
    return vecScale(vecAdd(vecSub(before, position), vecSub(after, position)), 100);
}


/**
 * The camera's eye, target, and lens at a shot's progress
 *
 * @param {Object} camera - The shot's camera
 * @param {Object} actors - The actors on the shot's set, by name
 * @param {number} progress - The shot's progress, 0 to 1
 * @returns {Object} The "eye", "target", and "lens"
 */
export function cinemaCameraAt(camera, actors, progress) {
    const ease = cinemaEase(camera.ease ?? 'easeInOut', progress);
    const subjectPosition = actors[camera.subject ?? '']?.position ?? null;
    let eye;
    let target;
    if (camera.move === 'orbit') {
        const center = subjectPosition ?? camera.center ?? [0, 0, 0];
        const angleStart = camera.angle ?? 0;
        const angle = (angleStart + ((camera.angleEnd ?? angleStart) - angleStart) * ease) * deg;
        const radius = camera.radius ?? 10;
        eye = vecAdd(center, [radius * Math.cos(angle), camera.height ?? 0, -radius * Math.sin(angle)]);
        target = vecAdd(center, camera.targetOffset ?? [0, 0, 0]);
    } else if (camera.move === 'track') {
        const base = subjectPosition ?? [0, 0, 0];
        const offset = camera.offset ?? [0, 0, -10];
        eye = vecAdd(base, vecLerp(offset, camera.offsetEnd ?? offset, ease));
        target = vecAdd(base, camera.targetOffset ?? [0, 0, 0]);
    } else {
        eye = camera.eye ?? [0, 0, -10];
        target = camera.target ?? [0, 0, 0];
        if (camera.move === 'dolly') {
            eye = vecLerp(eye, camera.eyeEnd ?? eye, ease);
            target = vecLerp(target, camera.targetEnd ?? target, ease);
        }
    }
    return {eye, target, 'lens': camera.lens ?? 1};
}


/**
 * Apply an ease curve to a progress
 *
 * @param {string} curve - The ease curve
 * @param {number} progress - The progress, 0 to 1
 * @returns {number}
 */
export function cinemaEase(curve, progress) {
    if (curve === 'linear') {
        return progress;
    } else if (curve === 'easeIn') {
        return progress * progress;
    } else if (curve === 'easeOut') {
        return progress * (2 - progress);
    }
    return progress * progress * (3 - 2 * progress);
}


/**
 * The opacity of a title fading in and (unless it holds) out over its duration
 *
 * @param {number} time - The time since the title began, in seconds
 * @param {number} duration - The title's duration, in seconds
 * @param {boolean} hold - If true, the title holds rather than fading out
 * @returns {number}
 */
export function cinemaFadeOpacity(time, duration, hold) {
    const fadeSeconds = Math.min(0.8, duration / 4);
    let opacity = Math.min(1, time / fadeSeconds);
    if (!hold) {
        opacity = Math.min(opacity, (duration - time) / fadeSeconds);
    }
    return Math.max(0, opacity);
}


/**
 * Fill a text's "{name}" placeholders from the film's variables
 *
 * @param {string} text - The text
 * @param {module:lib/cinema~Frame} frame - The frame
 * @param {?function} variablesFn - The variables function, variablesFn(frame) - or null for none
 * @returns {string}
 */
export function cinemaFill(text, frame, variablesFn) {
    if (variablesFn === null || !text.includes('{')) {
        return text;
    }
    let filled = text;
    for (const [name, value] of Object.entries(variablesFn(frame))) {
        filled = filled.replaceAll(`{${name}}`, String(value));
    }
    return filled;
}


//
// Overlay
//


/**
 * Draw a frame's cinematic overlay on a 2D canvas - the fade to black, the letterbox bars, the titles, and the closed
 * captions (white-on-black monospace lines with a "CC" badge)
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas's 2D context
 * @param {module:lib/cinema~Frame} frame - The frame
 * @param {number} width - The frame's width
 * @param {number} height - The frame's height
 * @param {Object} options - The "letterboxTop" and "letterboxBottom" (pixels), "bars" (if false, the letterbox's bars
 *     aren't drawn - the titles and captions keep clear of them, as of a heads-up display and controls over the picture),
 *     "fade" (if false, the fade isn't drawn), "titleY" (the main title's height, a fraction of the frame's - default
 *     0.38), and the "fontFamily", "textColor", "accentColor", and "dimColor"
 */
export function cinemaOverlay(ctx, frame, width, height, options) {
    const barTop = options.letterboxTop ?? 0;
    const barBottom = options.letterboxBottom ?? 0;
    const {fontFamily, textColor, accentColor, dimColor} = options;
    const wide = width >= 760;

    // The fade to black and the letterbox bars
    ctx.fillStyle = '#000000';
    if (frame.fade > 0 && (options.fade ?? true)) {
        ctx.globalAlpha = frame.fade;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
    }
    if (options.bars ?? true) {
        if (barTop > 0) {
            ctx.fillRect(0, 0, width, barTop);
        }
        if (barBottom > 0) {
            ctx.fillRect(0, height - barBottom, width, barBottom);
        }
    }

    // The titles - chapter cards below the top bar, the main title, subtitle, and credit stacked mid-frame, the end
    // credits rolling up the frame, and time cards at the top left
    const text = (value, textX, textY, size, fill, bold, align = 'center') => {
        drawText(ctx, value, textX, textY, {'font': fontFamily, size, fill, bold, align});
    };
    const titleY = Math.round(height * (options.titleY ?? 0.38));
    for (const title of frame.titles) {
        ctx.globalAlpha = title.opacity;
        if (title.style === 'chapter') {
            text(`CHAPTER ${title.chapter}`, width / 2, barTop + 56, 13, accentColor, true);
            text(title.text, width / 2, barTop + 96, Math.min(wide ? 36 : 26, width / 12), textColor, true);
        } else if (title.style === 'main') {
            text(title.text.toUpperCase(), width / 2, titleY, Math.min(wide ? 48 : 28, width / 15), textColor, true);
        } else if (title.style === 'subtitle') {
            text(title.text.toUpperCase(), width / 2, titleY + 38, Math.min(wide ? 18 : 14, width / 24), accentColor, true);
        } else if (title.style === 'time') {
            text(title.text.toUpperCase(), wide ? 32 : 16, barTop + (wide ? 40 : 28), wide ? 18 : 13, accentColor, true, 'start');
        } else if (title.style === 'lowerThird') {
            // The name, and its lines beneath it, above the bottom bar - and a rule beside them
            const [name, ...lines] = title.text.split('\n');
            const nameSize = wide ? 24 : 17;
            const lineSize = wide ? 15 : 12;
            const left = wide ? 40 : 18;
            const bottom = height - barBottom - (wide ? 36 : 22);
            const top = bottom - nameSize - (lineSize + 8) * lines.length;
            ctx.fillStyle = accentColor;
            ctx.fillRect(left, top - 4, 3, bottom - top + 10);
            text(name, left + 14, top + nameSize - 4, nameSize, textColor, true, 'start');
            lines.forEach((line, ixLine) => {
                text(line, left + 14, top + nameSize + (lineSize + 8) * (ixLine + 1) - 4, lineSize, dimColor, false, 'start');
            });
        } else if (title.style === 'roll') {
            // The roll rises from below the picture (between the letterbox bars) until its last line is above it
            const rollSize = wide ? 18 : 13;
            const lineHeight = 2 * rollSize;
            const lines = title.text.split('\n');
            const pictureBottom = height - barBottom;
            const rollTop = pictureBottom - title.progress * (pictureBottom - barTop + lineHeight * (lines.length + 1));
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, barTop, width, pictureBottom - barTop);
            ctx.clip();
            lines.forEach((line, ixLine) => {
                const lineY = rollTop + lineHeight * (ixLine + 1);
                if (line !== '' && lineY > barTop && lineY < pictureBottom + lineHeight) {
                    const [role, name = null] = line.split(' | ');
                    if (name === null) {
                        text(role.toUpperCase(), width / 2, lineY, rollSize, accentColor, true);
                    } else {
                        text(role, width / 2 - rollSize, lineY, rollSize, dimColor, false, 'end');
                        text(name, width / 2 + rollSize, lineY, rollSize, textColor, true, 'start');
                    }
                }
            });
            ctx.restore();
        } else {
            text(title.text, width / 2, titleY + 66, Math.min(14, width / 36), dimColor, false);
        }
        ctx.globalAlpha = 1;
    }

    // The closed captions, above the bottom bar
    const {dialogue} = frame;
    if (dialogue !== null) {
        const captionSize = wide ? 22 : 17;
        const charWidth = 0.6 * captionSize;
        const lineHeight = captionSize + 10;
        const maxChars = Math.floor(Math.min(900, width - 36) / charWidth) - 2;
        const lines = cinemaWrapText(`>> ${`${dialogue.speaker}: ${dialogue.text}`.toUpperCase()}`, maxChars);
        const captionTop = height - barBottom - 14 - lineHeight * lines.length;
        lines.forEach((line, ixLine) => {
            const lineWidth = (line.length + 2) * charWidth;
            const lineY = captionTop + lineHeight * ixLine;
            ctx.fillStyle = 'rgba(0,0,0,0.85)';
            ctx.fillRect((width - lineWidth) / 2, lineY, lineWidth, lineHeight);
            drawText(ctx, line, width / 2, lineY + captionSize + 2, {
                'font': 'Menlo, Consolas, monospace', 'size': captionSize, 'fill': '#ffffff', 'bold': false, 'align': 'center'
            });
        });
        ctx.strokeStyle = textColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(18, captionTop, 30, 20, 3);
        ctx.stroke();
        text('CC', 33, captionTop + 14.5, 11, textColor, true);
    }
}


/**
 * Draw text on a 2D canvas
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas's 2D context
 * @param {string} text - The text
 * @param {number} textX - The x of the text's alignment point
 * @param {number} textY - The y of the text's baseline
 * @param {Object} style - The text's "font" family, "size" (pixels), "fill" color, "bold", and "align" ("start",
 *     "center", or "end")
 */
export function drawText(ctx, text, textX, textY, style) {
    ctx.font = `${style.bold ? 'bold ' : ''}${style.size}px ${style.font}`;
    ctx.fillStyle = style.fill;
    ctx.textAlign = style.align;
    ctx.fillText(text, textX, textY);
}


/**
 * Wrap text to balanced lines of a maximum length
 *
 * @param {string} text - The text
 * @param {number} maxChars - The lines' maximum length
 * @returns {string[]}
 */
export function cinemaWrapText(text, maxChars) {
    const lines = cinemaWrapLines(text, maxChars);
    if (lines.length > 1) {
        const balanced = cinemaWrapLines(text, Math.ceil(text.length / lines.length) + 6);
        if (balanced.length === lines.length) {
            return balanced;
        }
    }
    return lines;
}


// Wrap text to lines of a maximum length
function cinemaWrapLines(text, maxChars) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line !== '' && line.length + 1 + word.length > maxChars) {
            lines.push(line);
            line = word;
        } else {
            line += (line !== '' ? ' ' : '') + word;
        }
    }
    lines.push(line);
    return lines;
}
