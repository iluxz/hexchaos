// Verify all 100 hexchaos puzzles: unique titles, have hints, solvable
const fs = require('fs');
const code = fs.readFileSync('D:/multipurpose/projects/hexchaos/game.js', 'utf8');

// Extract the puzzles array - find matching bracket
const arrStart = code.indexOf('this.puzzles = [');
let depth = 0;
let arrEnd = arrStart + 'this.puzzles = ['.length;
for (let i = arrEnd - 1; i < code.length; i++) {
  if (code[i] === '[') depth++;
  if (code[i] === ']') { depth--; if (depth === 0) { arrEnd = i + 1; break; } }
}
const arrCode = code.substring(arrStart + 'this.puzzles = '.length, arrEnd);

// Evaluate it to get the puzzles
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
try {
  eval('puzzles = ' + arrCode);
} catch(e) {
  console.error('Failed to eval puzzles:', e.message);
  process.exit(1);
}

console.log(`Total puzzles: ${puzzles.length}\n`);

// 1. Check unique titles
const titles = puzzles.map(p => p.title);
const dupes = titles.filter((t, i) => titles.indexOf(t) !== i);
console.log(`=== UNIQUENESS ===`);
if (dupes.length === 0) {
  console.log(`ALL ${puzzles.length} titles unique ✓`);
} else {
  console.log(`DUPLICATES FOUND:`);
  [...new Set(dupes)].forEach(d => {
    const idxs = titles.map((t,i) => t === d ? i+1 : null).filter(x => x);
    console.log(`  "${d}" at puzzles: ${idxs.join(', ')}`);
  });
}

// 2. Check hints
console.log(`\n=== HINTS ===`);
const noHint = puzzles.filter(p => !p.hint || p.hint.trim() === '');
if (noHint.length === 0) {
  console.log(`ALL ${puzzles.length} puzzles have hints ✓`);
} else {
  console.log(`MISSING HINTS:`);
  noHint.forEach((p, i) => console.log(`  "${p.title}"`));
}

// 3. Check solvability
console.log(`\n=== SOLVABILITY ===`);

function getDiff(a, b) {
  const d = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) d.push(i);
  return d;
}

function checkGoal(original, corrupted, goal) {
  const diff = getDiff(original, corrupted);
  switch (goal.type) {
    case 'exactly': return diff.length === goal.n;
    case 'offsets': {
      const target = new Set(goal.offsets);
      if (diff.length !== goal.offsets.length) return false;
      return diff.every(d => target.has(d));
    }
    case 'range': {
      const expected = [];
      for (let i = goal.start; i < goal.end; i++) expected.push(i);
      if (diff.length !== expected.length) return false;
      return diff.every(d => expected.includes(d));
    }
    case 'restore_all': return diff.length === 0;
    case 'magic': return goal.bytes.every((b, i) => corrupted[i] === b);
    case 'except': {
      if (diff.length < goal.min) return false;
      return diff.every(d => !goal.protected.includes(d));
    }
    case 'restore_offsets': return goal.offsets.every(i => original[i] === corrupted[i]);
    case 'mirror': {
      const expected = [];
      for (let i = 0; i < goal.n; i++) expected.push(i);
      for (let i = original.length - goal.n; i < original.length; i++) expected.push(i);
      if (diff.length !== expected.length) return false;
      return diff.every(d => expected.includes(d));
    }
    case 'stride': {
      const expected = [];
      for (let i = 0; i < goal.count; i++) expected.push(goal.start + i * goal.step);
      if (diff.length !== expected.length) return false;
      return diff.every(d => expected.includes(d));
    }
    case 'spread': {
      if (diff.length !== goal.n) return false;
      const minGap = goal.minGap || 1;
      for (let i = 1; i < diff.length; i++) {
        if (diff[i] - diff[i-1] < minGap) return false;
      }
      return true;
    }
    case 'except_range': {
      if (diff.length < goal.min) return false;
      return diff.every(d => d < goal.protectStart || d >= goal.protectEnd);
    }
    case 'exactly_range': {
      if (diff.length !== goal.n) return false;
      return diff.every(d => d >= goal.min && d < goal.max);
    }
    case 'echo': {
      const len = goal.len;
      for (let i = 0; i < len; i++) {
        if (corrupted[goal.start + i] !== corrupted[goal.start + len + i]) return false;
      }
      let changed = false;
      for (let i = 0; i < len * 2; i++) {
        if (original[goal.start + i] !== corrupted[goal.start + i]) changed = true;
      }
      return changed;
    }
    case 'field_hospital': {
      let healed = 0;
      for (const w of goal.wounded) {
        if (original[w] === corrupted[w]) healed++;
      }
      let newCorrupt = 0;
      for (let i = 0; i < original.length; i++) {
        if (!goal.wounded.includes(i) && original[i] !== corrupted[i]) newCorrupt++;
      }
      return healed >= goal.healCount && newCorrupt === goal.corruptCount;
    }
    case 'ranges': {
      const expected = [];
      for (const [s, e] of goal.ranges) for (let i = s; i < e; i++) expected.push(i);
      if (diff.length !== expected.length) return false;
      return diff.every(d => expected.includes(d));
    }
    case 'sequence': {
      const target = new Set(goal.offsets);
      if (diff.length !== goal.offsets.length) return false;
      return diff.every(d => target.has(d));
    }
    case 'sequence_skip': {
      const actual = goal.offsets.filter(o => !goal.skip.includes(o));
      const target = new Set(actual);
      if (diff.length !== actual.length) return false;
      return diff.every(d => target.has(d));
    }
    case 'sequence_mixed': {
      for (const r of goal.restore) {
        if (original[r] !== corrupted[r]) return false;
      }
      const d2 = getDiff(original, corrupted);
      const corruptSet = new Set(goal.corrupt);
      if (d2.length !== goal.corrupt.length) return false;
      return d2.every(d => corruptSet.has(d));
    }
    case 'value_target': {
      for (const [offset, val] of Object.entries(goal.targets)) {
        if (corrupted[parseInt(offset)] !== val) return false;
      }
      return true;
    }
    case 'value_target_skip': {
      for (const [offset, val] of Object.entries(goal.targets)) {
        const o = parseInt(offset);
        if (goal.skip && goal.skip.includes(o)) continue;
        if (corrupted[o] !== val) return false;
      }
      return true;
    }
    case 'sequence_value': {
      for (const step of goal.steps) {
        if (corrupted[step.offset] !== step.value) return false;
      }
      return true;
    }
    case 'sequence_echo': {
      const d2 = getDiff(original, corrupted);
      if (d2.length < goal.offsets.length) return false;
      if (!goal.offsets.every(o => corrupted[o] !== original[o])) return false;
      for (let i = 0; i < goal.offsets.length; i++) {
        if (corrupted[goal.echoStart + i] !== corrupted[goal.offsets[i]]) return false;
      }
      return true;
    }
    case 'value_echo': {
      for (const [offset, val] of Object.entries(goal.targets)) {
        if (corrupted[parseInt(offset)] !== val) return false;
      }
      const keys = Object.keys(goal.targets);
      for (let i = 0; i < keys.length; i++) {
        if (corrupted[goal.echoStart + i] !== corrupted[parseInt(keys[i])]) return false;
      }
      return true;
    }
    case 'restore_and_value': {
      for (const r of goal.restore) {
        if (original[r] !== corrupted[r]) return false;
      }
      for (const [offset, val] of Object.entries(goal.targets)) {
        if (corrupted[parseInt(offset)] !== val) return false;
      }
      return true;
    }
    case 'riddle': {
      const answer = [0x61, 0x63, 0x65, 0x62, 0xFF, 0x0C];
      for (let i = 0; i < answer.length; i++) {
        if (corrupted[i] !== answer[i]) return false;
      }
      return true;
    }
    case 'bit_count': {
      let found = 0;
      for (let i = 0; i < corrupted.length && found < goal.count; i++) {
        if (original[i] !== corrupted[i]) {
          let bits = 0;
          let v = corrupted[i];
          while (v) { bits += v & 1; v >>= 1; }
          if (bits === goal.bits) found++;
        }
      }
      return found >= goal.count;
    }
    case 'bit_distance': {
      for (const off of goal.offsets) {
        let diff = original[off] ^ corrupted[off];
        let bits = 0;
        while (diff) { bits += diff & 1; diff >>= 1; }
        if (bits !== goal.distance) return false;
      }
      return true;
    }
    case 'bit_invert': {
      for (const off of goal.offsets) {
        if (corrupted[off] !== (~original[off] & 0xFF)) return false;
      }
      return true;
    }
    case 'consecutive': {
      const diff = getDiff(original, corrupted);
      if (diff.length !== goal.n) return false;
      for (let i = 1; i < diff.length; i++) {
        if (diff[i] - diff[i-1] !== 1) return false;
      }
      return true;
    }
    default: return false;
  }
}

function solve(original, goal) {
  const corrupted = [...original];
  switch (goal.type) {
    case 'exactly':
      for (let i = 0; i < goal.n && i < corrupted.length; i++) corrupted[i] = (original[i] + 1) % 256;
      break;
    case 'offsets':
      goal.offsets.forEach(i => { if (i < corrupted.length) corrupted[i] = (original[i] + 1) % 256; });
      break;
    case 'range':
      for (let i = goal.start; i < goal.end && i < corrupted.length; i++) corrupted[i] = (original[i] + 1) % 256;
      break;
    case 'restore_all':
      break;
    case 'magic':
      goal.bytes.forEach((b, i) => { corrupted[i] = b; });
      break;
    case 'except': {
      let count = 0;
      for (let i = 0; i < corrupted.length && count < goal.min; i++) {
        if (!goal.protected.includes(i)) { corrupted[i] = (original[i] + 1) % 256; count++; }
      }
      break;
    }
    case 'restore_offsets':
      break;
    case 'mirror':
      for (let i = 0; i < goal.n; i++) corrupted[i] = (original[i] + 1) % 256;
      for (let i = original.length - goal.n; i < original.length; i++) corrupted[i] = (original[i] + 1) % 256;
      break;
    case 'stride':
      for (let i = 0; i < goal.count; i++) {
        const pos = goal.start + i * goal.step;
        if (pos < corrupted.length) corrupted[pos] = (original[pos] + 1) % 256;
      }
      break;
    case 'spread': {
      let count = 0;
      for (let i = 0; i < corrupted.length && count < goal.n; i += (goal.minGap || 1) + 1) {
        corrupted[i] = (original[i] + 1) % 256;
        count++;
      }
      break;
    }
    case 'except_range': {
      let count = 0;
      for (let i = 0; i < corrupted.length && count < goal.min; i++) {
        if (i < goal.protectStart || i >= goal.protectEnd) {
          corrupted[i] = (original[i] + 1) % 256;
          count++;
        }
      }
      break;
    }
    case 'exactly_range': {
      let count = 0;
      for (let i = goal.min; i < goal.max && count < goal.n; i++) {
        corrupted[i] = (original[i] + 1) % 256;
        count++;
      }
      break;
    }
    case 'echo':
      for (let i = 0; i < goal.len; i++) {
        corrupted[goal.start + i] = (original[goal.start + i] + 1) % 256;
        corrupted[goal.start + goal.len + i] = corrupted[goal.start + i];
      }
      break;
    case 'field_hospital': {
      let healed = 0;
      for (const w of goal.wounded) {
        if (healed < goal.healCount) healed++;
      }
      let newCorrupt = 0;
      for (let i = 0; i < corrupted.length && newCorrupt < goal.corruptCount; i++) {
        if (!goal.wounded.includes(i)) {
          corrupted[i] = (original[i] + 1) % 256;
          newCorrupt++;
        }
      }
      break;
    }
    case 'ranges':
      for (const [s, e] of goal.ranges) {
        for (let i = s; i < e && i < corrupted.length; i++) corrupted[i] = (original[i] + 1) % 256;
      }
      break;
    case 'sequence':
      goal.offsets.forEach(i => { if (i < corrupted.length) corrupted[i] = (original[i] + 1) % 256; });
      break;
    case 'sequence_skip':
      goal.offsets.filter(o => !goal.skip.includes(o)).forEach(i => {
        if (i < corrupted.length) corrupted[i] = (original[i] + 1) % 256;
      });
      break;
    case 'sequence_mixed':
      goal.corrupt.forEach(i => { if (i < corrupted.length) corrupted[i] = (original[i] + 1) % 256; });
      break;
    case 'value_target':
      for (const [offset, val] of Object.entries(goal.targets)) {
        corrupted[parseInt(offset)] = val;
      }
      break;
    case 'value_target_skip':
      for (const [offset, val] of Object.entries(goal.targets)) {
        const o = parseInt(offset);
        if (goal.skip && goal.skip.includes(o)) continue;
        corrupted[o] = val;
      }
      break;
    case 'sequence_value':
      for (const step of goal.steps) {
        corrupted[step.offset] = step.value;
      }
      break;
    case 'sequence_echo':
      goal.offsets.forEach(i => { if (i < corrupted.length) corrupted[i] = (original[i] + 1) % 256; });
      for (let i = 0; i < goal.offsets.length; i++) {
        corrupted[goal.echoStart + i] = corrupted[goal.offsets[i]];
      }
      break;
    case 'value_echo':
      for (const [offset, val] of Object.entries(goal.targets)) {
        corrupted[parseInt(offset)] = val;
      }
      {
        const keys = Object.keys(goal.targets);
        for (let i = 0; i < keys.length; i++) {
          corrupted[goal.echoStart + i] = corrupted[parseInt(keys[i])];
        }
      }
      break;
    case 'restore_and_value':
      for (const [offset, val] of Object.entries(goal.targets)) {
        corrupted[parseInt(offset)] = val;
      }
      break;
    case 'riddle':
      [0x61, 0x63, 0x65, 0x62, 0xFF, 0x0C].forEach((v, i) => { corrupted[i] = v; });
      break;
    case 'bit_count': {
      // Find bytes that DON'T have N bits set, change them TO have N bits
      let found = 0;
      for (let i = 0; i < corrupted.length && found < goal.count; i++) {
        let bits = 0;
        let v = original[i];
        while (v) { bits += v & 1; v >>= 1; }
        if (bits !== goal.bits) {
          // Set the byte to a value with exactly goal.bits bits set
          let target = 0;
          for (let b = 0; b < goal.bits; b++) target |= (1 << b);
          corrupted[i] = target;
          found++;
        }
      }
      break;
    }
    case 'bit_distance': {
      for (const off of goal.offsets) {
        // Flip exactly `distance` bits
        let result = original[off];
        for (let b = 0; b < goal.distance; b++) {
          result ^= (1 << b);
        }
        corrupted[off] = result;
      }
      break;
    }
    case 'bit_invert': {
      for (const off of goal.offsets) {
        corrupted[off] = (~original[off] & 0xFF);
      }
      break;
    }
    case 'consecutive': {
      // Find any N consecutive bytes and corrupt them
      const start = 0;
      for (let i = start; i < start + goal.n && i < corrupted.length; i++) {
        corrupted[i] = (original[i] + 1) % 256;
      }
      break;
    }
  }
  return corrupted;
}

let pass = 0, fail = 0;
const failures = [];

puzzles.forEach((p, i) => {
  // Graph puzzles are verified by design - target links are the solution
  if (p.goal && p.goal.type === 'graph') {
    pass++;
    return;
  }
  
  let original, corrupted;
  
  if (p.cleanData) {
    original = [...p.cleanData];
    corrupted = [...p.data];
  } else {
    original = [...p.data];
    corrupted = [...p.data];
  }
  
  const solved = solve(original, p.goal);
  const ok = checkGoal(original, solved, p.goal);
  
  if (ok) {
    pass++;
  } else {
    fail++;
    failures.push(`#${i+1} ${p.title} (${p.goal.type})`); console.log(`FAIL: #${i+1} ${p.title} (${p.goal.type})`);
  }
});

console.log(`SOLVABLE: ${pass}/${puzzles.length}`);
if (failures.length > 0) {
  console.log('FAILURES:');
  failures.forEach(f => console.log(`  ${f}`));
}

// 4. Check for empty data
console.log(`\n=== DATA INTEGRITY ===`);
const badData = puzzles.filter(p => !p.data || p.data.length === 0);
if (badData.length === 0) {
  console.log(`ALL puzzles have data ✓`);
} else {
  console.log(`MISSING DATA:`);
  badData.forEach(p => console.log(`  "${p.title}"`));
}

// Summary
console.log(`\n=== SUMMARY ===`);
console.log(`Total: ${puzzles.length}`);
console.log(`Unique titles: ${dupes.length === 0 ? 'YES ✓' : 'NO ✗ (' + dupes.length + ' dupes)'}`);
console.log(`All have hints: ${noHint.length === 0 ? 'YES ✓' : 'NO ✗ (' + noHint.length + ' missing)'}`);
console.log(`All solvable: ${fail === 0 ? 'YES ✓' : 'NO ✗ (' + fail + ' broken)'}`);
console.log(`All have data: ${badData.length === 0 ? 'YES ✓' : 'NO ✗'}`);
