// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The application's fonts and colors
 *
 * @module lib/style
 */


/** The font family */
export const fontFamily = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** The text color */
export const textColor = 'rgba(225,235,255,0.95)';

/** The dim text color */
export const textDim = 'rgba(170,190,225,0.85)';

/** The accent color */
export const accentColor = '#7fd8ff';

/** The panel fill color */
export const panelFill = 'rgba(8,14,34,0.72)';

/** The panel stroke color */
export const panelStroke = 'rgba(127,216,255,0.35)';

/** The cinematic overlay's colors and font */
export const overlayStyle = {fontFamily, textColor, accentColor, 'dimColor': textDim};
