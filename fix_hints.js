// Step 1: Rewrite hints as riddles (safe string replacements only)
const fs = require('fs');
let code = fs.readFileSync('D:/multipurpose/projects/hexchaos/game.js', 'utf8');

const riddleHints = {
  'SURGICAL STRIKE': 'the alphabet has a beginning, a middle, and a point where letters turn to numbers. strike at those three landmarks.',
  'PRECISION REPAIR': 'four wounded bytes lie at irregular intervals. find them by comparing what changed against what should be.',
  'DIAGONAL': 'each row of 16 holds one victim. not the first, not the third — the one right after the beginning of each row.',
  'PHANTOM': 'five ghosts hide at odd positions in the first ten bytes. only the odd ones. exorcise them all.',
  'LOCKPICK': 'six locks sit at equal intervals of five. every fifth tumbler from the first lock must be picked.',
  'GENESIS': 'the very first byte. position zero. one single strike at the origin of all chaos.',
  'OMEGA': 'every odd position from 1 to 25. the odd ones only. thirteen victims of parity.',
  'OFFSET ASSASSIN': 'two early, one in the first quarter, one near the middle. each roughly doubling from the last.',
  'RESTORE SIX': 'four bytes sit at positions that double: 1, then 4, then 8... the pattern continues twice more. fix all six.',
  'DIAGONAL II': 'same as diagonal but offset by one — not the first byte of each row, but the one immediately after.',
  'LOCKPICK II': 'eight locks at intervals of six. the pattern starts at 3 and repeats every 6 bytes.',
  'GENESIS II': 'not the start, not the end — the exact middle of a 64-byte file.',
  'OMEGA II': 'every even position from 0 to 30. sixteen bytes of even-numbered corruption.',
  'PHANTOM II': 'every fourth byte starting from zero is wounded. 0, 4, 8... eight of them total.',
  'CROSS': 'the first AND last byte of every row must fall. eight victims across four rows.',
  'SEQUENCE': 'four bytes at intervals of ten, starting from five. hit them in ascending order.',
  'SEQ WALL': 'eight consecutive bytes forming a wall. build it left to right, one byte at a time.',
  'SEQ DIAGONAL': 'follow the diagonal: start at top-left, jump down one row and right one column each step.',
  'SEQ BACKWARDS': 'five bytes counting by tens, but run the countdown backwards — start at forty, end at zero.',
  'SEQ MIRROR': 'bounce between the extremes: first byte, last byte, second byte, second-to-last... three pairs.',
  'SEQ + MINE': 'five bytes at intervals of ten from five. hidden dangers lurk between them — stay on target.',
  'SEQ + SHIELD': 'five bytes at intervals of twelve from three, but one is shielded. skip it, corrupt the other four.',
  'SEQ + GOLD': 'four bytes at intervals of eight from eight. one of them gleams gold — hit it for bonus.',
  'SEQ + CHAIN': 'corrupt the chain trigger at ten, then continue to thirty and fifty. the chain does the rest.',
  'SEQ + HEAL': 'three bytes at intervals of twenty from five. healing stations nearby can fix any wounds you cause.',
  'SEQ SCATTER': 'four bytes spread wide: two, eighteen, thirty-four, fifty. ascending order through the wilderness.',
  'SEQ ZIGZAG': 'start top-left, drop one row, back to start of that row, drop again. a zigzag path.',
  'SEQ FAKE MINE': 'three bytes at intervals of twenty from fifteen. some look dangerous but are harmless decoys.',
  'SEQ + RESTORE': 'first heal three wounded bytes, then corrupt two fresh ones at forty and fifty.',
  'SEQ EXACTLY': 'four bytes at intervals of fourteen from seven. no collateral damage allowed.',
  'SEQ MIRROR II': 'extreme bounce: far left, far right, then a pair closer to center, then the innermost pair.',
  'SEQ + KEY': 'unlock with the key at eight, then strike at twenty and forty in order.',
  'SEQ SPIRAL': 'go straight down the first column, then come back up the second column.',
  'SEQ STAR': 'start at center, then hit the four edges, then the four midpoints. radiate outward.',
  'SEQ + MINEFIELD': 'five bytes at intervals of ten from five, through a dense minefield. precision required.',
  'SEQ + ECHO': 'corrupt four consecutive bytes from zero, then their echo must match four bytes later.',
  'SEQ PRIME': 'the prime numbers from 2 to 19, in ascending order. eight primes to corrupt.',
  'FINAL COUNTDOWN': 'the last five bytes, but count backwards: 63, 62, 61, 60, 59.',
  'VALUE TARGET': 'spell the first four letters of the alphabet in ASCII hex values.',
  'VT HEX': 'spell the game name (6 letters) in ASCII hex, byte by byte.',
  'VT ZERO': 'ten consecutive bytes starting at ten must become absolute zero.',
  'VT MAX': 'the first four bytes must be turned to their maximum possible value.',
  'VT COUNT': 'count from zero to nine, each byte holding its own index as its value.',
  'VT SEQ + VALUE': 'three values set in order: AA at five, BB at fifteen, CC at twenty-five.',
  'VT ASCII': 'spell Hello in ASCII hex across the first five bytes.',
  'VT ALTERNATE': 'AA and 00 repeating across eight bytes. a binary heartbeat.',
  'VT + MINE': 'set the first four bytes to the deadbeef pattern — but one position is booby-trapped.',
  'VT + SHIELD': 'set six consecutive bytes to 01-06, but one is shielded and must be skipped.',
  'VT + SEQ': 'set AA at ten, BB at thirty, CC at fifty — in that specific order.',
  'VT ZERO WIDE': 'the entire first half of the file must become zeros. thirty-two bytes of nothing.',
  'VT PATTERN': 'create a pattern that looks like binary digits: 01, 00, 10, 00, 01, 00, 10, 00.',
  'VT + GOLD': 'set the first four bytes to the cafe babe pattern — one position pays bonus.',
  'VT + KEY': 'unlock the key at position zero first, then set positions 10-13 to ABCD in hex.',
  'VT + RESTORE': 'heal three wounded bytes at the start, then set positions 20-23 to all-ones (FF).',
  'VT DECREASING': 'count down from 8 to 1 across the first eight bytes.',
  'VT + CHAIN': 'trigger the chain at position five, then set position twenty to 42 (the answer).',
  'VT + SEQ WIDE': 'FF at zero, 00 at center, 80 at the very last byte — in that order.',
  'VT HEX SPELL': 'spell GOOBY! in ASCII hex across seven bytes (include the exclamation).',
  'VT + MINEFIELD': 'set bytes 0-5 to values 01-06, but mines and decoys lurk nearby.',
  'VT + ALL': 'combine everything: unlock key, dodge mines, then set AA, BB, CC at 10, 20, 30 in order.',
  'VT + ECHO': 'set the first four bytes to DEAD BEEF, then bytes 4-7 must perfectly mirror them.',
  'VT BINARY': 'create a pattern that looks like it could be binary digits written in hex.',
  'BINARY GATE': 'binary mode! spell HELLO using binary values for each ASCII letter.',
  'BINARY HUNTER': 'hunt for bytes where binary has exactly two 1s. count the bits in each byte!',
  'VALLEY': 'walls of maximum value on both sides, floor of zeros between.',
  'ASCENDING': 'each byte exactly 10 more than the last, starting at 0x10.',
  'PALINDROME': 'a palindrome in hex — mirror the values around the center point.',
  'BIT FLIP': 'each byte must differ from original by exactly one bit — hamming distance of 1.',
  'INVERTED BITS': 'invert every bit — 01 becomes FE, FF becomes 00, the exact opposite.',
  'HAMMING': 'hamming distance of 2 — flip exactly two bits in each of the first eight bytes.',
  'CONSECUTIVE': 'any four bytes in a row — a straight line of corruption, your choice of where.',
};

let count = 0;
for (const [title, riddle] of Object.entries(riddleHints)) {
  // Find hint after this title and replace it
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(title:\\s*'${escaped}'[\\s\\S]*?hint:\\s*')[^']*(')`, 'm');
  if (regex.test(code)) {
    code = code.replace(regex, `$1${riddle}$2`);
    count++;
  }
}
console.log(`Rewrote ${count} hints`);

fs.writeFileSync('D:/multipurpose/projects/hexchaos/game.js', code, 'utf8');

// Verify
try {
  new Function(code);
  console.log('SYNTAX OK');
} catch(e) {
  console.log('SYNTAX ERROR:', e.message);
}
