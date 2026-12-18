// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {createElements, renderElements} from '../lib/elements.js';
import {JSDOM} from 'jsdom/lib/api.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('renderElements', () => {
    const {window} = new JSDOM('<div id="parent"><p>Old</p></div>');
    const parent = window.document.getElementById('parent');

    // The element model replaces the parent's children
    renderElements(parent, [
        {'html': 'h1', 'elem': {'text': 'Title'}},
        {'html': 'p', 'attr': {'class': 'note'}, 'elem': [{'text': 'Hello, '}, {'html': 'b', 'elem': {'text': 'world'}}]}
    ]);
    assert.equal(parent.innerHTML, '<h1>Title</h1><p class="note">Hello, <b>world</b></p>');

    // Render again
    renderElements(parent, {'html': 'span', 'elem': {'text': 'Again'}});
    assert.equal(parent.innerHTML, '<span>Again</span>');

    // Null renders nothing
    renderElements(parent, null);
    assert.equal(parent.innerHTML, '');
});


test('createElements', () => {
    const {document} = new JSDOM().window;

    // Null and undefined element models create nothing
    assert.deepEqual(createElements(document, null), []);
    assert.deepEqual(createElements(document, undefined), []);
    assert.deepEqual(createElements(document, []), []);

    // A text node - its text isn't markup
    const [text] = createElements(document, {'text': '<b>&</b>'});
    assert.equal(text.nodeType, document.defaultView.Node.TEXT_NODE);
    assert.equal(text.textContent, '<b>&</b>');

    // An element with no attributes or children
    const [element] = createElements(document, {'html': 'br'});
    assert.equal(element.outerHTML, '<br>');
});


test('createElements, arrays', () => {
    const {document} = new JSDOM().window;

    // Nested arrays are flattened, and nulls are skipped
    const nodes = createElements(document, [{'html': 'i'}, null, [[{'text': 'a'}, undefined], {'html': 'u'}]]);
    assert.equal(nodes.length, 3);
    assert.deepEqual(nodes.map((node) => node.nodeName), ['I', '#text', 'U']);
});


test('createElements, attributes', () => {
    const {document} = new JSDOM().window;

    // Attribute values are strings, and null and undefined values are omitted
    const [element] = createElements(document, {
        'html': 'input', 'attr': {'type': 'checkbox', 'value': 5, 'checked': true, 'disabled': null, 'title': undefined, 'name': ''}
    });
    assert.equal(element.getAttribute('type'), 'checkbox');
    assert.equal(element.getAttribute('value'), '5');
    assert.equal(element.getAttribute('checked'), 'true');
    assert.equal(element.hasAttribute('disabled'), false);
    assert.equal(element.hasAttribute('title'), false);
    assert.equal(element.getAttribute('name'), '');
    assert.equal(element.attributes.length, 4);
});


test('createElements, SVG', () => {
    const {document} = new JSDOM().window;
    const [svg] = createElements(document, {
        'svg': 'svg', 'attr': {'width': 20, 'height': 10},
        'elem': {'svg': 'circle', 'attr': {'cx': 5, 'cy': 5, 'r': 4}}
    });
    assert.equal(svg.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(svg.firstChild.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(svg.outerHTML, '<svg width="20" height="10"><circle cx="5" cy="5" r="4"></circle></svg>');

    // HTML elements are in the HTML namespace
    const [div] = createElements(document, {'html': 'div'});
    assert.equal(div.namespaceURI, 'http://www.w3.org/1999/xhtml');
});


test('createElements, callbacks', () => {
    const {window} = new JSDOM();
    const {document} = window;
    const events = [];
    const [button] = createElements(document, {
        'html': 'button',
        'elem': {'text': 'Go'},
        'callback': {
            'click': (event) => {
                events.push(['click', event.type]);
            },
            'keydown': (event) => {
                events.push(['keydown', event.key]);
            }
        }
    });
    button.dispatchEvent(new window.MouseEvent('click'));
    button.dispatchEvent(new window.KeyboardEvent('keydown', {'key': 'Enter'}));
    button.dispatchEvent(new window.MouseEvent('click'));
    assert.deepEqual(events, [['click', 'click'], ['keydown', 'Enter'], ['click', 'click']]);
});


test('createElements, nodes', () => {
    const {document} = new JSDOM().window;

    // A DOM node is used as-is
    const canvas = document.createElement('canvas');
    const [div] = createElements(document, {'html': 'div', 'elem': [{'text': 'A'}, canvas]});
    assert.equal(div.lastChild, canvas);
    assert.equal(div.outerHTML, '<div>A<canvas></canvas></div>');
    assert.deepEqual(createElements(document, canvas), [canvas]);
});
