// Step 2: Replace 8 worst clicking simulators with genuinely different mechanics
const fs = require('fs');
let code = fs.readFileSync('D:/multipurpose/projects/hexchaos/game.js', 'utf8');

const replacements = [
  {
    oldTitle: 'SEQ STRIKE',
    newTitle: 'BINARY HUNTER',
    newPuzzle: `{ title: 'BINARY HUNTER', desc: 'Find bytes whose value has exactly 2 bits set (03, 05, 06, 09...) and corrupt 5 of them', hint: 'hunt for bytes where binary has exactly two 1s. count the bits in each byte!', data: pad('FIND_THE_BYTES_WITH_EXACTLY_TWO_BITS_SET_HUNTER'), goal: { type: 'bit_count', bits: 2, count: 5 }, attempts: 6, diff: 5 }`,
  },
  {
    oldTitle: 'SEQ WALL',
    newTitle: 'VALLEY',
    newPuzzle: `{ title: 'VALLEY', desc: 'Shape bytes 0-15 into a valley: FF at edges, 00 in middle', hint: 'walls of maximum value on both sides, floor of zeros between', data: pad('SHAPE_A_VALLEY_OF_BYTES_WITH_WALLS_ON_BOTH_SIDES'), goal: { type: 'value_target', targets: { 0: 0xFF, 1: 0xFF, 2: 0xFF, 3: 0xFF, 4: 0xFF, 5: 0xFF, 6: 0xFF, 7: 0xFF, 8: 0x00, 9: 0x00, 10: 0x00, 11: 0x00, 12: 0x00, 13: 0x00, 14: 0x00, 15: 0x00 } }, attempts: 8, diff: 5 }`,
  },
  {
    oldTitle: 'SEQ NARROW',
    newTitle: 'ASCENDING',
    newPuzzle: `{ title: 'ASCENDING', desc: 'Make bytes 0-7 read 10, 20, 30, 40, 50, 60, 70, 80 in hex', hint: 'each byte exactly 10 more than the last, starting at 0x10', data: pad('CREATE_AN_ASCENDING_SEQUENCE_OF_TEN_ACROSS_EIGHT'), goal: { type: 'value_target', targets: { 0: 0x10, 1: 0x20, 2: 0x30, 3: 0x40, 4: 0x50, 5: 0x60, 6: 0x70, 7: 0x80 } }, attempts: 8, diff: 5 }`,
  },
  {
    oldTitle: 'SEQ COUNTDOWN',
    newTitle: 'PALINDROME',
    newPuzzle: `{ title: 'PALINDROME', desc: 'Make bytes 0-7 read 01 02 03 04 04 03 02 01 (forwards = backwards)', hint: 'a palindrome in hex — mirror the values around the center point', data: pad('CREATE_A_HEX_PALINDROME_ACROSS_THE_FIRST_EIGHT_BYTES'), goal: { type: 'value_target', targets: { 0: 0x01, 1: 0x02, 2: 0x03, 3: 0x04, 4: 0x04, 5: 0x03, 6: 0x02, 7: 0x01 } }, attempts: 8, diff: 5 }`,
  },
  {
    oldTitle: 'VT ZERO',
    newTitle: 'BIT FLIP',
    newPuzzle: `{ title: 'BIT FLIP', desc: 'Flip exactly ONE bit in each of bytes 0-3', hint: 'each byte must differ from original by exactly one bit — hamming distance of 1', data: pad('FLIP_EXACTLY_ONE_BIT_IN_EACH_OF_THE_FIRST_FOUR'), goal: { type: 'bit_distance', offsets: [0, 1, 2, 3], distance: 1 }, attempts: 6, diff: 5 }`,
  },
  {
    oldTitle: 'VT MAX',
    newTitle: 'INVERTED BITS',
    newPuzzle: `{ title: 'INVERTED BITS', desc: 'Bitwise NOT the first 4 bytes (flip every single bit)', hint: 'invert every bit — 01 becomes FE, FF becomes 00, the exact opposite', data: pad('INVERT_EVERY_SINGLE_BIT_IN_THE_FIRST_FOUR_BYTES'), goal: { type: 'bit_invert', offsets: [0, 1, 2, 3] }, attempts: 6, diff: 4 }`,
  },
  {
    oldTitle: 'VT ZERO WIDE',
    newTitle: 'HAMMING',
    newPuzzle: `{ title: 'HAMMING', desc: 'Make each of bytes 0-7 differ by exactly 2 bits from original', hint: 'hamming distance of 2 — flip exactly two bits in each of the first eight bytes', data: pad('ACHIEVE_A_HAMMING_DISTANCE_OF_TWO_FOR_EACH_BYTE'), goal: { type: 'bit_distance', offsets: [0, 1, 2, 3, 4, 5, 6, 7], distance: 2 }, attempts: 8, diff: 5 }`,
  },
  {
    oldTitle: 'OFFSET ASSASSIN',
    newTitle: 'CONSECUTIVE',
    newPuzzle: `{ title: 'CONSECUTIVE', desc: 'Corrupt exactly 4 consecutive bytes somewhere in the file', hint: 'any four bytes in a row — a straight line of corruption, your choice of where', data: pad('PICK_ANY_FOUR_ADJACENT_BYTES_AND_CORRUPT_THEM_ALL'), goal: { type: 'consecutive', n: 4 }, attempts: 5, diff: 4 }`,
  },
];

let replaced = 0;
for (const r of replacements) {
  // Find the puzzle object: from { before title to matching }
  const titleIdx = code.indexOf(`title: '${r.oldTitle}'`);
  if (titleIdx < 0) {
    console.log(`SKIP: "${r.oldTitle}" not found`);
    continue;
  }
  
  // Find the opening { before this title
  let openIdx = code.lastIndexOf('{', titleIdx);
  if (openIdx < 0) { console.log(`SKIP: no opening brace for "${r.oldTitle}"`); continue; }
  
  // Find matching closing }
  let depth = 0;
  let closeIdx = -1;
  for (let i = openIdx; i < code.length; i++) {
    if (code[i] === '{') depth++;
    if (code[i] === '}') { depth--; if (depth === 0) { closeIdx = i; break; } }
  }
  if (closeIdx < 0) { console.log(`SKIP: no closing brace for "${r.oldTitle}"`); continue; }
  
  // Also consume trailing comma if present
  let endIdx = closeIdx + 1;
  if (code[endIdx] === ',') endIdx++;
  
  // Replace
  code = code.substring(0, openIdx) + r.newPuzzle + ',' + code.substring(endIdx);
  replaced++;
  console.log(`Replaced "${r.oldTitle}" → "${r.newTitle}"`);
}

console.log(`\nReplaced ${replaced} puzzles`);

fs.writeFileSync('D:/multipurpose/projects/hexchaos/game.js', code, 'utf8');

// Verify
try {
  new Function(code);
  console.log('SYNTAX OK');
} catch(e) {
  console.log('SYNTAX ERROR:', e.message);
}
