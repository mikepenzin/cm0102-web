// The words under the list of problems of a browser that cannot run the game (loader.js blocked). Pure, for the test.
// A block that is only about memory says nothing of the browser's version: a TV box with Chrome 158 could not give a page
// the engine's memory, and its owner went hunting for newer Chrome (11 December 2026). The memory problem of an iPhone or
// iPad keeps its words (its device and system), and a block with a JSPI problem too keeps the version line.
export const MEMORY_TEXT = { key: 'This browser does not give a page the {size} MB of memory that the engine needs ({error}).' };
export const MEMORY_KEY = MEMORY_TEXT.key;
export const memoryOnly = (problems) => problems.length > 0 && problems.every((p) => p?.key === MEMORY_KEY);

// { key, vars } for the paragraph under the list: device is 'iPhone', 'iPad' or null.
export function blockedNote(problems, device) {
  const system = device === 'iPad' ? 'iPadOS' : 'iOS';
  if (device) return { key: 'It runs on an {device} with {system} 27 or later, and on a computer in Chrome 137 or later or Safari 27 or later.', vars: { device, system } };
  if (memoryOnly(problems)) return { key: 'This device can\'t give a browser page that much memory: a TV box or an older phone often can\'t, whatever the browser\'s version. The game runs on a computer, an iPad, or a recent phone.' };
  return { key: 'It runs in Chrome 137 or later, and in Safari 27 or later: on an iPhone or iPad with iOS or iPadOS 27, in Safari or Chrome.' };
}
