// Check for puzzles with identical goal mechanics (not just titles)
const fs = require('fs');
const code = fs.readFileSync('D:/multipurpose/projects/hexchaos/game.js', 'utf8');

const arrStart = code.indexOf('this.puzzles = [');
let depth = 0;
let arrEnd = arrStart + 'this.puzzles = ['.length;
for (let i = arrEnd - 1; i < code.length; i++) {
  if (code[i] === '[') depth++;
  if (code[i] === ']') { depth--; if (depth === 0) { arrEnd = i + 1; break; } }
}
const arrCode = code.substring(arrStart + 'this.puzzles = '.length, arrEnd);

const pad = (s, n = 64) => {
  const a = [...s].map(c => c.charCodeAt(0));
  while (a.length < n) a.push(a.length % 256);
  return a;
};
const makeData = (text, corruptOffsets = [], xorVal = 0xAA) => {
  const a = pad(text);
  corruptOffsets.forEach(i => { if (i < a.length) a[i] ^= xorVal; });
  return a;
};
const makeSpecial = (pairs) => {
  const s = new Array(64).fill(0);
  pairs.forEach(([off, type]) => { if (off < 64) s[off] = type; });
  return s;
};

let puzzles = [];
eval('puzzles = ' + arrCode);

// Create a "goal signature" for each puzzle
function goalSignature(goal) {
  // Normalize the goal to a comparable string
  const sorted = JSON.stringify(goal, Object.keys(goal).sort());
  return sorted;
}

// Group by goal type first
const byType = {};
puzzles.forEach((p, i) => {
  const type = p.goal.type;
  if (!byType[type]) byType[type] = [];
  byType[type].push({ idx: i + 1, title: p.title, goal: p.goal });
});

console.log('=== GOAL TYPE DISTRIBUTION ===');
Object.entries(byType).sort((a, b) => b[1].length - a[1].length).forEach(([type, list]) => {
  console.log(`  ${type}: ${list.length} puzzles`);
});

// Find exact goal duplicates (same type AND same parameters)
console.log('\n=== EXACT GOAL DUPLICATES ===');
const sigMap = {};
puzzles.forEach((p, i) => {
  const sig = goalSignature(p.goal);
  if (!sigMap[sig]) sigMap[sig] = [];
  sigMap[sig].push({ idx: i + 1, title: p.title });
});

let exactDupes = 0;
Object.entries(sigMap).forEach(([sig, list]) => {
  if (list.length > 1) {
    exactDupes++;
    console.log(`  DUPLICATE GOAL:`);
    list.forEach(p => console.log(`    #${p.idx} "${p.title}"`));
    console.log(`    goal: ${sig.substring(0, 120)}...`);
  }
});
if (exactDupes === 0) console.log('  None! All goals have unique parameters');

// Find near-duplicates: same type + similar parameters
console.log('\n=== NEAR-DUPLICATES (same type, similar params) ===');
const nearDupes = [];
Object.entries(byType).forEach(([type, list]) => {
  if (list.length < 2) return;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i].goal;
      const b = list[j].goal;
      let similar = false;
      
      // Check for similar parameters
      if (type === 'exactly' && a.n === b.n) similar = true;
      if (type === 'offsets' && JSON.stringify(a.offsets) === JSON.stringify(b.offsets)) similar = true;
      if (type === 'range' && a.start === b.start && a.end === b.end) similar = true;
      if (type === 'magic' && JSON.stringify(a.bytes) === JSON.stringify(b.bytes)) similar = true;
      if (type === 'except' && a.min === b.min && JSON.stringify(a.protected) === JSON.stringify(b.protected)) similar = true;
      if (type === 'mirror' && a.n === b.n) similar = true;
      if (type === 'stride' && a.start === b.start && a.step === b.step && a.count === b.count) similar = true;
      if (type === 'spread' && a.n === b.n && (a.minGap||1) === (b.minGap||1)) similar = true;
      if (type === 'except_range' && a.min === b.min && a.protectStart === b.protectStart && a.protectEnd === b.protectEnd) similar = true;
      if (type === 'exactly_range' && a.n === b.n && a.min === b.min && a.max === b.max) similar = true;
      if (type === 'echo' && a.start === b.start && a.len === b.len) similar = true;
      if (type === 'sequence' && JSON.stringify(a.offsets) === JSON.stringify(b.offsets)) similar = true;
      if (type === 'value_target' && JSON.stringify(a.targets) === JSON.stringify(b.targets)) similar = true;
      if (type === 'sequence_value' && JSON.stringify(a.steps) === JSON.stringify(b.steps)) similar = true;
      if (type === 'restore_offsets' && JSON.stringify(a.offsets) === JSON.stringify(b.offsets)) similar = true;
      
      if (similar) {
        nearDupes.push({ a: list[i], b: list[j], type });
      }
    }
  }
});

if (nearDupes.length === 0) {
  console.log('  None! No near-duplicates found');
} else {
  nearDupes.forEach(d => {
    console.log(`  [${d.type}] #${d.a.idx} "${d.a.title}" ≈ #${d.b.idx} "${d.b.title}"`);
  });
}

// Also check: do any puzzles have the same data AND same goal?
console.log('\n=== IDENTICAL PUZZLES (same data + goal) ===');
const fullSig = {};
puzzles.forEach((p, i) => {
  const sig = JSON.stringify(p.data) + '|' + JSON.stringify(p.goal);
  if (!fullSig[sig]) fullSig[sig] = [];
  fullSig[sig].push({ idx: i + 1, title: p.title });
});
let fullDupes = 0;
Object.values(fullSig).forEach(list => {
  if (list.length > 1) {
    fullDupes++;
    list.forEach(p => console.log(`  #${p.idx} "${p.title}"`));
  }
});
if (fullDupes === 0) console.log('  None!');

console.log('\n=== SUMMARY ===');
console.log(`Exact goal duplicates: ${exactDupes}`);
console.log(`Near-duplicates: ${nearDupes.length}`);
console.log(`Identical puzzles: ${fullDupes}`);
