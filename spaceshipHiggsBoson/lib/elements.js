// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * Render element models to the DOM. An element model is an object - an HTML element ("html": its tag name, "attr":
 * its attributes, "elem": its children, and "callback": its event listeners, by event), an SVG element ("svg"), or a
 * text node ("text") - or an array of element models. Null and undefined element models render nothing.
 *
 * @module lib/elements
 */


// The SVG namespace
const svgNamespace = 'http://www.w3.org/2000/svg';


/**
 * Render an element model, replacing a parent element's children
 *
 * @param {Element} parent - The parent element
 * @param {*} elements - The element model
 */
export function renderElements(parent, elements) {
    parent.replaceChildren(...createElements(parent.ownerDocument, elements));
}


/**
 * Create the DOM nodes of an element model
 *
 * @param {Document} document - The document
 * @param {*} elements - The element model
 * @returns {Node[]}
 */
export function createElements(document, elements) {
    if (elements === null || elements === undefined) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((element) => createElements(document, element));
    } else if (elements instanceof document.defaultView.Node) {
        return [elements];
    } else if ('text' in elements) {
        return [document.createTextNode(elements.text)];
    }
    const element = 'svg' in elements ?
        document.createElementNS(svgNamespace, elements.svg) :
        document.createElement(elements.html);
    for (const [name, value] of Object.entries(elements.attr ?? {})) {
        if (value !== null && value !== undefined) {
            element.setAttribute(name, String(value));
        }
    }
    for (const [event, listener] of Object.entries(elements.callback ?? {})) {
        element.addEventListener(event, listener);
    }
    element.append(...createElements(document, elements.elem));
    return [element];
}
