// ===============================================================
// SOUND ENGINE (Web Audio API)
// ===============================================================
const Sfx = {
  ctx: null,
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  },
  beep(freq = 440, dur = 0.08, type = 'square', vol = 0.15) {
    this.init();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  },
  click() { if (localStorage.getItem('hexchaos_sfx') === 'off') return; this.beep(800, 0.05, 'square', 0.08); },
  corrupt() { if (localStorage.getItem('hexchaos_sfx') === 'off') return; this.beep(200, 0.15, 'sawtooth', 0.12); },
  success() {
    if (localStorage.getItem('hexchaos_sfx') === 'off') return;
    this.beep(523, 0.12, 'sine', 0.15);
    setTimeout(() => this.beep(659, 0.12, 'sine', 0.15), 100);
    setTimeout(() => this.beep(784, 0.2, 'sine', 0.15), 200);
  },
  fail() { if (localStorage.getItem('hexchaos_sfx') === 'off') return; this.beep(200, 0.3, 'sawtooth', 0.15); setTimeout(() => this.beep(150, 0.4, 'sawtooth', 0.15), 150); },
  achievement() {
    if (localStorage.getItem('hexchaos_sfx') === 'off') return;
    this.beep(660, 0.1, 'sine', 0.12);
    setTimeout(() => this.beep(880, 0.1, 'sine', 0.12), 80);
    setTimeout(() => this.beep(1100, 0.15, 'sine', 0.12), 160);
  },
  navigate() { if (localStorage.getItem('hexchaos_sfx') === 'off') return; this.beep(600, 0.04, 'sine', 0.06); },
};

// ===============================================================
// PARTICLE BACKGROUND
// ===============================================================
const Particles = {
  canvas: null,
  ctx: null,
  particles: [],
  init() {
    this.canvas = document.getElementById('particles');
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    for (let i = 0; i < 80; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 2 + 0.5,
        alpha: Math.random() * 0.3 + 0.05,
        color: ['#ff4444', '#4488ff', '#44ff88', '#ffcc44'][Math.floor(Math.random() * 4)],
      });
    }
    this.animate();
  },
  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  },
  animate() {
    const { ctx, canvas, particles } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(() => this.animate());
  },
};

// ===============================================================
// GAME LOGIC
// ===============================================================
const Game = {
  screen: 'title-screen',
  puzzles: [],
  completed: [],
  stars: [],
  current: 0,
  attemptsLeft: 0,
  attemptsUsed: 0,
  original: [],
  corrupted: [],
  selected: null,
  specialBytes: [],
  keyUnlocked: false,
  starPenalty: 0,
  mineHit: false,
  tutStep: 0,

  // free roam
  frPath: null,
  frName: '',
  frOriginal: [],
  frCorrupted: [],
  frSelected: null,

  tutorial: [
    'welcome to <span class="highlight">hexchaos</span>',
    'files are made of <span class="highlight">bytes</span>: values from <span style="color:var(--green)">00</span> to <span style="color:var(--red)">FF</span>',
    'each byte is <span class="highlight">2 hex digits</span>: <span style="color:var(--yellow)">0x48</span> = the letter <span style="color:var(--green)">H</span><br><br><span style="color:var(--dim);font-size:14px">48 in hex = 72 in decimal = ASCII "H"</span>',
    'the left column shows the <span class="highlight">offset</span> (position in the file)<br><br><span style="color:var(--dim);font-size:14px">offset 00000000 = first byte<br>offset 0000000F = 16th byte</span>',
    'the middle shows <span class="highlight">hex values</span><br><br><span style="font-size:16px"><span style="color:var(--hex)">48 65 6C 6C 6F</span></span><br><span style="color:var(--dim);font-size:13px">= "Hello" in ASCII</span>',
    'the right shows the <span class="highlight">ASCII</span> interpretation<br><br><span style="color:var(--green);font-size:16px">Hello</span><br><span style="color:var(--dim);font-size:13px">readable characters shown, others as "."</span>',
    'your goal: <span class="highlight">corrupt specific bytes</span> to solve each puzzle<br><br><span style="color:var(--dim);font-size:13px">double-click a byte to randomize it<br>click a byte to select it for editing</span>',
    'changed bytes appear in <span class="highlight" style="color:var(--changed)">orange/red</span> so you can track them<br><br><span style="font-size:16px"><span style="color:var(--hex)">48</span> <span style="color:var(--changed)">F4</span> <span style="color:var(--hex)">6C</span> <span style="color:var(--changed)">A2</span></span><br><span style="color:var(--dim);font-size:13px">bytes 1 and 3 are corrupted</span>',
    'you have <span class="highlight">limited attempts</span> - think before you corrupt<br><br><span style="color:var(--dim);font-size:13px">submit wrong = lose an attempt<br>run out = puzzle failed</span>',
    'earn <span class="highlight">stars</span> by solving with fewer attempts<br><br><span style="font-size:24px;color:var(--yellow)">★ ★ ★</span><br><span style="color:var(--dim);font-size:13px">3 stars = no wasted attempts</span>',
    'complete all 105 puzzles to unlock <span class="highlight">FREE ROAM</span><br><br><span style="color:var(--dim);font-size:13px">open any file, corrupt it, save it, launch it</span>',
    'the chaos awaits, agent. <span class="highlight">good luck.</span>',
  ],

  achievements: new Set(),

  init() {
    this.buildPuzzles();
    this.loadProgress();
    this.babyMode = localStorage.getItem('hexchaos_baby') === 'on';
    this.updateMenu();
    Particles.init();
    this.initSecrets();
    document.addEventListener('keydown', (e) => this.onKey(e));
  },

  loadProgress() {
    try {
      const s = JSON.parse(localStorage.getItem('hexchaos_save') || '{}');
      this.completed = s.completed || Array(this.puzzles.length).fill(false);
      this.stars = s.stars || Array(this.puzzles.length).fill(0);
      // Migrate old saves: resize arrays to match current puzzle count
      while (this.completed.length < this.puzzles.length) this.completed.push(false);
      while (this.stars.length < this.puzzles.length) this.stars.push(0);
      this.completed.length = this.puzzles.length;
      this.stars.length = this.puzzles.length;
      this.achievements = new Set(s.achievements || []);
      this.secretsFound = new Set(s.secrets || []);
      this.titleClicks = s.titleClicks || 0;
      this.coins = s.coins || 0;
      this.totalCoinsEarned = s.totalCoinsEarned || 0;
      this.level = s.level || 1;
      this.xp = s.xp || 0;
      this.ownedItems = new Set(s.ownedItems || []);
      this.powerups = s.powerups || { extraAttempt: 0, hintReveal: 0, timeFreeze: 0 };
    } catch {
      this.completed = Array(this.puzzles.length).fill(false);
      this.stars = Array(this.puzzles.length).fill(0);
    }
  },

  saveProgress() {
    localStorage.setItem('hexchaos_save', JSON.stringify({
      completed: this.completed,
      stars: this.stars,
      achievements: [...this.achievements],
      secrets: [...this.secretsFound],
      titleClicks: this.titleClicks,
      coins: this.coins,
      totalCoinsEarned: this.totalCoinsEarned,
      level: this.level,
      xp: this.xp,
      ownedItems: [...this.ownedItems],
      powerups: this.powerups,
    }));
  },

  buildPuzzles() {
    const pad = (s, n = 64) => {
      const a = [...s].map(c => c.charCodeAt(0));
      while (a.length < n) a.push(a.length % 256);
      return a;
    };

    this.puzzles = [
      {
        title: 'FIRST CORRUPTION',
        desc: 'Corrupt exactly 3 bytes anywhere',
        hint: 'double-click any 3 bytes to randomize them, then hit SUBMIT',
        data: pad('hello world, this is a test file for chaos!!'),
        goal: { type: 'exactly', n: 3 },
        attempts: 5, diff: 1,
      },
      {
        title: 'SURGICAL STRIKE',
        desc: 'Corrupt ONLY offsets 0, 5, and 10 (0x00, 0x05, 0x0A)',
        hint: 'the alphabet has a beginning, a middle, and a point where letters turn to numbers. strike at those three landmarks.',
        data: pad('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'),
        goal: { type: 'offsets', offsets: [0, 5, 10] },
        attempts: 5, diff: 2,
      },
      {
        title: 'ZONE DESTROYER',
        desc: 'Corrupt ALL bytes from offset 8 to 15 (inclusive)',
        hint: 'you need to corrupt bytes 8,9,10,11,12,13,14,15 - NOT 16!',
        data: pad('0123456789ABCDEFGHIJ'),
        goal: { type: 'range', start: 8, end: 16 },
        attempts: 5, diff: 2,
      },
      {
        title: 'FORENSICS',
        desc: '3 bytes are corrupted! Find and restore them all',
        hint: 'click bytes to compare - changed ones show in orange. double-click to restore.',
        data: (() => {
          const a = pad('the quick brown fox jumps over the lazy dog');
          a[3] ^= 0xFF; a[10] ^= 0xFF; a[20] ^= 0xFF;
          return a;
        })(),
        cleanData: pad('the quick brown fox jumps over the lazy dog'),
        goal: { type: 'restore_all' },
        attempts: 5, diff: 3,
      },
      {
        title: 'IMPERSONATOR',
        desc: "Change the first 4 bytes to 4D 5A 90 00 (fake an EXE header)",
        hint: 'double-click each of the first 4 bytes and set them to the target values',
        data: pad('PK\x03\x04rest of the file data for testing purposes'),
        goal: { type: 'magic', bytes: [0x4D, 0x5A, 0x90, 0x00] },
        attempts: 8, diff: 3,
      },
      {
        title: 'MINEFIELD',
        desc: 'Corrupt at least 5 bytes, but DO NOT touch offsets 0, 4, 8',
        hint: 'offsets 0, 4, and 8 are PROTECTED (shown in purple) - corrupt any other 5+ bytes. careful of hidden mines!',
        data: pad('PROTECT THESE: xxx KEEP SAFE'),
        goal: { type: 'except', min: 5, protected: [0, 4, 8] },
        special: (() => { const s = new Array(64).fill(0); s[7] = 1; s[19] = 7; s[31] = 1; s[43] = 7; s[55] = 1; return s; })(),
        attempts: 5, diff: 4,
      },
      {
        title: 'PRECISION REPAIR',
        desc: 'Restore ONLY offsets 2, 7, 15, 22 - leave other corruption alone',
        hint: 'four wounded bytes lie at irregular intervals. find them by comparing what changed against what should be.',
        data: (() => {
          const a = pad('FIX ONLY THE DAMAGED PARTS OF THIS FILE');
          [2, 7, 15, 22].forEach(i => a[i] ^= 0xAA);
          return a;
        })(),
        cleanData: pad('FIX ONLY THE DAMAGED PARTS OF THIS FILE'),
        goal: { type: 'restore_offsets', offsets: [2, 7, 15, 22] },
        attempts: 5, diff: 4,
      },
      {
        title: 'CHAOS MASTER',
        desc: 'Corrupt exactly 8 bytes. No more, no less.',
        hint: 'the final challenge of the basics. 8 bytes. precise chaos.',
        data: pad('FINAL TEST: can you corrupt exactly 8 bytes???'),
        goal: { type: 'exactly', n: 8 },
        attempts: 4, diff: 5,
      },
      {
        title: 'MIRROR',
        desc: 'Corrupt bytes 0-3 AND the last 4 bytes (mirror corruption)',
        hint: 'corrupt the first 4 bytes and the last 4 bytes. nothing in between.',
        data: pad('MIRROR MIRROR ON THE WALL WHO IS THE CORRUPTED ONE'),
        goal: { type: 'mirror', n: 4 },
        attempts: 5, diff: 3,
      },
      {
        title: 'CHECKSUM',
        desc: 'Corrupt bytes at offsets 2, 4, 6, 8, 10 (every 2nd starting at 2)',
        hint: 'every other byte starting from offset 2: 2,4,6,8,10',
        data: pad('0123456789ABCDEFGHIJ0123456789'),
        goal: { type: 'stride', start: 2, step: 2, count: 5 },
        attempts: 5, diff: 3,
      },
      {
        title: 'DIAGONAL',
        desc: 'Corrupt bytes 0, 16, 32, 48 (first byte of each row)',
        hint: 'each row of 16 holds one victim. not the first, not the third — the one right after the beginning of each row.',
        data: pad('ROW_STARTS_HERE_AND_EVERY_BYTE_AFTER_IS_PROTECTED_OK'),
        goal: { type: 'offsets', offsets: [0, 16, 32, 48] },
        attempts: 5, diff: 4,
      },
      {
        title: 'PHANTOM',
        desc: 'File is pre-corrupted at offsets 1, 3, 5, 7, 9. Restore ONLY those.',
        hint: 'five ghosts hide at odd positions in the first ten bytes. only the odd ones. exorcise them all.',
        data: (() => {
          const a = pad('FIND THE PHANTOM BYTES HIDING IN PLAIN SIGHT');
          [1, 3, 5, 7, 9].forEach(i => a[i] ^= 0x55);
          return a;
        })(),
        cleanData: pad('FIND THE PHANTOM BYTES HIDING IN PLAIN SIGHT'),
        goal: { type: 'restore_offsets', offsets: [1, 3, 5, 7, 9] },
        attempts: 5, diff: 3,
      },
      {
        title: 'WALL',
        desc: 'Corrupt bytes 0 through 7 (a solid wall of corruption)',
        hint: 'corrupt exactly bytes 0,1,2,3,4,5,6,7 - a contiguous block',
        data: pad('BUILD A WALL OF CORRUPTION ACROSS THE FIRST BYTES'),
        goal: { type: 'range', start: 0, end: 8 },
        attempts: 4, diff: 2,
      },
      {
        title: 'SCATTER',
        desc: 'Corrupt exactly 12 bytes spread across the file',
        hint: 'any 12 bytes, but they must be spread out (no two adjacent)',
        data: pad('SCATTER THE CHAOS EVENLY THROUGHOUT THE ENTIRE FILE'),
        goal: { type: 'spread', n: 12 },
        attempts: 6, diff: 4,
      },
      {
        title: 'FORTRESS',
        desc: 'Corrupt 6+ bytes but offsets 0-7 and last 8 bytes are PROTECTED',
        hint: 'the beginning and end are safe zones - corrupt only the middle',
        data: pad('FORTRESS_WALLS_PROTECT_THE_START_AND_END_OF_THIS_DATA'),
        goal: { type: 'except_range', min: 6, protectStart: 8, protectEnd: 56 },
        attempts: 5, diff: 4,
      },
      {
        title: 'GHOST',
        desc: 'Change bytes 0-3 to DE AD BE EF',
        hint: 'set the first 4 bytes to the legendary deadbeef pattern',
        data: pad('THIS FILE NEEDS A DEADBEEF SIGNATURE FOR REASONS'),
        goal: { type: 'magic', bytes: [0xDE, 0xAD, 0xBE, 0xEF] },
        attempts: 6, diff: 3,
      },
      {
        title: 'INVERTED',
        desc: 'Corrupt ALL bytes EXCEPT offsets 8-15',
        hint: 'flip everything except the middle 8 bytes of the first row',
        data: pad('KEEP THESE BYTES SAFE WHILE DESTROYING EVERYTHING ELSE'),
        goal: { type: 'except_range', min: 40, protectStart: 8, protectEnd: 16 },
        attempts: 6, diff: 5,
      },
      {
        title: 'STEGANO',
        desc: 'Corrupt bytes 4, 12, 20, 28, 36 (every 8th starting at 4)',
        hint: 'hidden pattern: every 8th byte starting from offset 4',
        data: pad('HIDDEN MESSAGE IN THE SPACING BETWEEN THESE VERY BYTES'),
        goal: { type: 'stride', start: 4, step: 8, count: 5 },
        attempts: 5, diff: 4,
      },
      {
        title: 'BOMB',
        desc: 'Corrupt exactly 16 bytes, but NOT in the first or last row',
        hint: '16 bytes total, all between offset 15 and offset 48',
        data: pad('DEFUSE THE BYTE BOMB BY TARGETING ONLY THE MIDDLE SECTION'),
        goal: { type: 'exactly_range', n: 16, min: 16, max: 48 },
        attempts: 5, diff: 5,
      },
      {
        title: 'ECHO',
        desc: 'Bytes 0-3 must equal bytes 4-7 after corruption (copy pattern)',
        hint: 'corrupt bytes 0-3, then set bytes 4-7 to the SAME values',
        data: pad('THE FIRST FOUR BYTES MUST ECHO INTO THE NEXT FOUR NOW'),
        goal: { type: 'echo', start: 0, len: 4 },
        attempts: 6, diff: 5,
      },
      {
        title: 'LOCKPICK',
        desc: 'Restore bytes 5, 10, 15, 20, 25, 30 (every 5th from 5)',
        hint: 'six locks sit at equal intervals of five. every fifth tumbler from the first lock must be picked.',
        data: (() => {
          const a = pad('PICK THE LOCK BY RESTORING EVERY FIFTH BYTE BACK');
          [5, 10, 15, 20, 25, 30].forEach(i => a[i] ^= 0xFF);
          return a;
        })(),
        cleanData: pad('PICK THE LOCK BY RESTORING EVERY FIFTH BYTE BACK'),
        goal: { type: 'restore_offsets', offsets: [5, 10, 15, 20, 25, 30] },
        attempts: 5, diff: 4,
      },
      {
        title: 'GENESIS',
        desc: 'Corrupt exactly 1 byte at offset 0. The purest chaos.',
        hint: 'the very first byte. position zero. one single strike at the origin of all chaos.',
        data: pad('A SINGLE BYTE OF CORRUPTION TO RULE THEM ALL OVERWRITE'),
        goal: { type: 'offsets', offsets: [0] },
        attempts: 3, diff: 3,
      },
      {
        title: 'OMEGA',
        desc: 'The ultimate test: corrupt exactly 13 bytes in odd positions only',
        hint: 'every odd position from 1 to 25. the odd ones only. thirteen victims of parity.',
        data: pad('ODD POSITIONS ONLY FOR THE FINAL CHALLENGE OF CHAOS_X'),
        goal: { type: 'offsets', offsets: [1,3,5,7,9,11,13,15,17,19,21,23,25] },
        attempts: 6, diff: 5,
      },
      {
        title: 'KEYMASTER',
        desc: 'A KEY byte locks the file. Corrupt the key FIRST, then corrupt 4 more bytes.',
        hint: 'the blue KEY byte must be corrupted before any other byte unlocks',
        data: pad('FIND THE KEY AND UNLOCK THE CHAOS WITHIN THIS FILE'),
        goal: { type: 'exactly', n: 5 },
        special: (() => { const s = new Array(64).fill(0); s[4] = 6; s[22] = 1; s[40] = 1; return s; })(),
        attempts: 5, diff: 4,
      },
      {
        title: 'GOLD RUSH',
        desc: 'Corrupt 4 bytes including the GOLD byte for a bonus star',
        hint: 'the gold byte gives +1 star if you corrupt it. corrupt exactly 4 bytes.',
        data: pad('FIND THE GOLDEN BYTE AND CLAIM YOUR BONUS REWARD_OK'),
        goal: { type: 'exactly', n: 4 },
        special: (() => { const s = new Array(64).fill(0); s[3] = 4; s[35] = 4; return s; })(),
        attempts: 5, diff: 3,
      },
      {
        title: 'CHAIN REACTION',
        desc: 'Corrupt the CHAIN byte - it will auto-corrupt its neighbor!',
        hint: 'the orange chain byte corrupts the next byte automatically. use it wisely.',
        data: pad('TRIGGER THE CHAIN REACTION AND WATCH THE CORRUPTION_SPREAD'),
        goal: { type: 'exactly', n: 6 },
        special: (() => { const s = new Array(64).fill(0); s[11] = 5; s[42] = 5; return s; })(),
        attempts: 5, diff: 4,
      },
      {
        title: 'FIELD HOSPITAL',
        desc: '6 bytes are wounded! Heal 3 of them using HEAL bytes, then corrupt exactly 2 new bytes.',
        hint: 'the red-tinted bytes are pre-corrupted (wounded). touch green HEAL bytes to restore them. then corrupt 2 fresh bytes.',
        data: (() => {
          const a = pad('FIX THE WOUND THEN STRIKE TWICE AT THE UNMARKED');
          [2, 8, 14, 22, 30, 38].forEach(i => a[i] ^= 0x99);
          return a;
        })(),
        cleanData: pad('FIX THE WOUND THEN STRIKE TWICE AT THE UNMARKED'),
        goal: { type: 'field_hospital', healCount: 3, corruptCount: 2, wounded: [2, 8, 14, 22, 30, 38] },
        special: (() => { const s = new Array(64).fill(0); s[5] = 8; s[27] = 8; s[47] = 8; s[52] = 1; s[58] = 7; return s; })(),
        attempts: 6, diff: 4,
      },
      { title: 'DOUBLE TROUBLE', desc: 'Corrupt exactly 7 bytes', hint: 'any 7 bytes, no more no less', data: [68,79,85,66,76,69,32,84,72,69,32,84,82,79,85,66,76,69,32,87,73,84,72,32,83,73,88,32,66,89,84,69,83,32,79,70,32,67,79,82,82,85,80,84,73,79,78,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"exactly","n":7}, attempts: 4, diff: 2 },
      { title: 'CONSECUTIVE', desc: 'Corrupt exactly 4 consecutive bytes somewhere in the file', hint: 'any four bytes in a row — a straight line of corruption, your choice of where', data: pad('PICK_ANY_FOUR_ADJACENT_BYTES_AND_CORRUPT_THEM_ALL'), goal: { type: 'consecutive', n: 4 }, attempts: 5, diff: 4 },
      { title: 'DOUBLE WALL', desc: 'Corrupt bytes 0-7 AND 16-23', hint: 'two solid walls of 8 bytes each', data: [84,87,79,95,87,65,76,76,83,95,79,70,95,67,79,82,82,85,80,84,73,79,78,95,83,69,80,65,82,65,84,69,68,95,66,89,95,83,65,70,69,84,89,95,83,80,65,67,69,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"ranges","ranges":[[0,8],[16,24]]}, attempts: 4, diff: 3 },
      { title: 'RESTORE SIX', desc: 'Restore 6 pre-corrupted bytes at offsets 1,4,8,12,16,20', hint: 'four bytes sit at positions that double: 1, then 4, then 8... the pattern continues twice more. fix all six.', data: [82,239,83,84,229,82,69,32,254,72,69,83,239,32,83,73,242,32,87,79,255,78,68,69,68,32,66,89,84,69,83,32,84,79,32,84,72,69,73,82,32,71,76,79,82,89,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [82,69,83,84,79,82,69,32,84,72,69,83,69,32,83,73,88,32,87,79,85,78,68,69,68,32,66,89,84,69,83,32,84,79,32,84,72,69,73,82,32,71,76,79,82,89,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"restore_offsets","offsets":[1,4,8,12,16,20]}, attempts: 5, diff: 3 },
      { title: 'SPARSE', desc: 'Corrupt exactly 4 bytes with gaps of 3+ between them', hint: 'no two corrupted bytes can be within 3 positions', data: [75,69,69,80,95,87,73,68,69,95,71,65,80,83,95,66,69,84,87,69,69,78,95,89,79,85,82,95,67,79,82,82,85,80,84,73,79,78,95,84,65,82,71,69,84,83,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"spread","n":4,"minGap":3}, attempts: 5, diff: 4 },
      { title: 'FORTRESS II', desc: 'Corrupt 8+ bytes but protect offsets 0-3 and last 4', hint: 'edges are safe, middle is chaos', data: [80,82,79,84,69,67,84,95,84,72,69,95,69,68,71,69,83,95,87,72,73,76,69,95,67,79,82,82,85,80,84,73,78,71,95,84,72,69,95,73,78,84,69,82,73,79,82,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"except_range","min":8,"protectStart":4,"protectEnd":56}, attempts: 5, diff: 4 },
      { title: 'DEADBEEF II', desc: 'Change bytes 0-7 to DE AD BE EF CA FE BA BE', hint: 'the legendary 8-byte magic pattern', data: [83,69,84,95,84,72,69,95,70,73,82,83,84,95,69,73,71,72,84,95,66,89,84,69,83,95,84,79,95,84,72,69,95,76,69,71,69,78,68,65,82,89,95,80,65,84,84,69,82,78,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"magic","bytes":[222,173,190,239,202,254,186,190]}, attempts: 6, diff: 4 },
      { title: 'INVERTED II', desc: 'Corrupt ALL except bytes 4-11', hint: 'keep8 bytes safe, destroy everything else', data: [75,69,69,80,95,65,78,95,69,73,71,72,84,95,66,89,84,69,95,87,73,78,68,79,87,95,83,65,70,69,95,65,77,73,68,83,84,95,84,79,84,65,76,95,67,72,65,79,83,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"except_range","min":48,"protectStart":4,"protectEnd":12}, attempts: 6, diff: 5 },
      { title: 'MIRROR II', desc: 'Corrupt first 6 + last 6 bytes', hint: 'bigger mirror this time', data: [65,95,76,65,82,71,69,82,95,77,73,82,82,79,82,95,83,80,65,78,78,73,78,71,95,84,72,69,95,70,73,82,83,84,95,65,78,68,95,76,65,83,84,95,66,89,84,69,83,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"mirror","n":6}, attempts: 4, diff: 3 },
      { title: 'CHECKSUM II', desc: 'Corrupt every 3rd byte starting at offset 0', hint: '0, 3, 6, 9, 12, 15, 18, 21', data: [69,86,69,82,89,95,84,72,73,82,68,95,66,89,84,69,95,71,69,84,83,95,84,72,69,95,67,79,82,82,85,80,84,73,79,78,95,84,82,69,65,84,77,69,78,84,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"stride","start":0,"step":3,"count":8}, attempts: 5, diff: 3 },
      { title: 'DIAGONAL II', desc: 'Corrupt bytes 1, 17, 33, 49 (second byte of each row)', hint: 'same as diagonal but offset by one — not the first byte of each row, but the one immediately after.', data: [84,72,69,95,83,69,67,79,78,68,95,66,89,84,69,95,79,70,95,69,65,67,72,95,82,79,87,95,70,65,76,76,83,95,84,79,95,67,79,82,82,85,80,84,73,79,78,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"offsets","offsets":[1,17,33,49]}, attempts: 5, diff: 4 },
      { title: 'SCATTER II', desc: 'Corrupt 16 bytes, none adjacent', hint: 'twice as many as before, still no neighbors', data: [83,67,65,84,84,69,82,95,83,73,88,84,69,69,78,95,66,89,84,69,83,95,87,73,68,69,76,89,95,65,67,82,79,83,83,95,84,72,69,95,76,65,78,68,83,67,65,80,69,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"spread","n":16,"minGap":1}, attempts: 6, diff: 4 },
      { title: 'WALL II', desc: 'Corrupt bytes 8-23 (a 16-byte wall)', hint: 'double width wall this time', data: [65,95,83,73,88,84,69,69,78,95,66,89,84,69,95,87,65,76,76,95,83,84,82,69,84,67,72,73,78,71,95,65,67,82,79,83,83,95,84,72,69,95,77,73,68,68,76,69,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"range","start":8,"end":24}, attempts: 4, diff: 3 },
      { title: 'ECHO II', desc: 'Bytes 8-11 must equal bytes 12-15', hint: 'echo pattern shifted to the middle', data: [84,72,69,95,77,73,68,68,76,69,95,66,89,84,69,83,95,77,85,83,84,95,69,67,72,79,95,84,72,69,73,82,95,78,69,73,71,72,66,79,82,83,95,78,79,87,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"echo","start":8,"len":4}, attempts: 5, diff: 4 },
      { title: 'STEGANO II', desc: 'Corrupt every 6th byte starting at offset 1', hint: '1, 7, 13, 19, 25, 31, 37, 43, 49, 55', data: [72,73,68,68,69,78,95,80,65,84,84,69,82,78,95,69,86,69,82,89,95,83,73,88,84,72,95,66,89,84,69,95,70,82,79,77,95,79,70,70,83,69,84,95,79,78,69,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"stride","start":1,"step":6,"count":10}, attempts: 5, diff: 4 },
      { title: 'LOCKPICK II', desc: 'Restore bytes 3, 9, 15, 21, 27, 33, 39, 45', hint: 'eight locks at intervals of six. the pattern starts at 3 and repeats every 6 bytes.', data: [69,73,71,226,84,95,76,79,67,225,83,95,84,79,95,250,73,67,75,95,65,254,95,82,69,71,85,230,65,82,95,83,73,242,95,66,89,84,69,245,71,65,80,83,44,135,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [69,73,71,72,84,95,76,79,67,75,83,95,84,79,95,80,73,67,75,95,65,84,95,82,69,71,85,76,65,82,95,83,73,88,95,66,89,84,69,95,71,65,80,83,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"restore_offsets","offsets":[3,9,15,21,27,33,39,45]}, attempts: 5, diff: 4 },
      { title: 'GENESIS II', desc: 'Corrupt exactly 1 byte at offset 32', hint: 'not the start, not the end — the exact middle of a 64-byte file.', data: [65,95,83,73,78,71,76,69,95,66,89,84,69,95,82,73,71,72,84,95,73,78,95,84,72,69,95,77,73,68,68,76,69,95,79,70,95,84,72,69,95,67,72,65,79,83,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"offsets","offsets":[32]}, attempts: 3, diff: 3 },
      { title: 'OMEGA II', desc: 'Corrupt all even offsets 0-30', hint: 'every even position from 0 to 30. sixteen bytes of even-numbered corruption.', data: [65,76,76,95,69,86,69,78,95,80,79,83,73,84,73,79,78,83,95,73,78,95,84,72,69,95,70,73,82,83,84,95,72,65,76,70,95,77,85,83,84,95,70,65,76,76,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"offsets","offsets":[0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30]}, attempts: 6, diff: 5 },
      { title: 'BOMB II', desc: 'Corrupt exactly 10 bytes between offsets 20-40', hint: 'tight window, exact count', data: [68,69,70,85,83,69,95,84,72,73,83,95,66,79,77,66,95,87,73,84,72,73,78,95,65,95,84,69,78,95,66,89,84,69,95,87,73,78,68,79,87,95,72,69,82,69,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"exactly_range","n":10,"min":20,"max":40}, attempts: 5, diff: 4 },
      { title: 'PHANTOM II', desc: 'Restore 8 bytes at offsets 0,4,8,12,16,20,24,28', hint: 'every fourth byte starting from zero is wounded. 0, 4, 8... eight of them total.', data: [248,69,83,84,229,82,69,95,239,86,69,82,243,95,70,79,255,82,84,72,245,66,89,84,239,95,70,82,229,77,95,84,72,69,95,86,69,82,89,95,66,69,71,73,78,78,73,78,71,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [82,69,83,84,79,82,69,95,69,86,69,82,89,95,70,79,85,82,84,72,95,66,89,84,69,95,70,82,79,77,95,84,72,69,95,86,69,82,89,95,66,69,71,73,78,78,73,78,71,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"restore_offsets","offsets":[0,4,8,12,16,20,24,28]}, attempts: 5, diff: 4 },
      { title: 'CROSS', desc: 'Corrupt bytes 0, 16, 32, 48 AND 7, 23, 39, 55', hint: 'the first AND last byte of every row must fall. eight victims across four rows.', data: [67,82,79,83,83,95,80,65,84,84,69,82,78,95,70,73,82,83,84,95,65,78,68,95,76,65,83,84,95,66,89,84,69,95,79,70,95,69,86,69,82,89,95,82,79,87,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"offsets","offsets":[0,7,16,23,32,39,48,55]}, attempts: 5, diff: 4 },
      { title: 'SEQUENCE', desc: 'Corrupt bytes 5, 15, 25, 35 IN THAT ORDER', hint: 'four bytes at intervals of ten, starting from five. hit them in ascending order.', data: [67,79,82,82,85,80,84,95,84,72,69,83,69,95,70,79,85,82,95,66,89,84,69,83,95,73,78,95,84,72,69,95,69,88,65,67,84,95,79,82,68,69,82,95,71,73,86,69,78,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[5,15,25,35]}, attempts: 5, diff: 4, milestone: 'sequence' },
      { title: 'BINARY HUNTER', desc: 'Find bytes whose value has exactly 2 bits set (03, 05, 06, 09...) and corrupt 5 of them', hint: 'hunt for bytes where binary has exactly two 1s. count the bits in each byte!', data: pad('FIND_THE_BYTES_WITH_EXACTLY_TWO_BITS_SET_HUNTER'), goal: { type: 'bit_count', bits: 2, count: 5 }, attempts: 6, diff: 5 },
      { title: 'VALLEY', desc: 'Shape bytes 0-15 into a valley: FF at edges, 00 in middle', hint: 'walls of maximum value on both sides, floor of zeros between', data: pad('SHAPE_A_VALLEY_OF_BYTES_WITH_WALLS_ON_BOTH_SIDES'), goal: { type: 'value_target', targets: { 0: 0xFF, 1: 0xFF, 2: 0xFF, 3: 0xFF, 4: 0xFF, 5: 0xFF, 6: 0xFF, 7: 0xFF, 8: 0x00, 9: 0x00, 10: 0x00, 11: 0x00, 12: 0x00, 13: 0x00, 14: 0x00, 15: 0x00 } }, attempts: 8, diff: 5 },
      { title: 'SEQ DIAGONAL', desc: 'Corrupt 0, 17, 34, 51 in order', hint: 'follow the diagonal: start at top-left, jump down one row and right one column each step.', data: [70,79,76,76,79,87,95,84,72,69,95,68,73,65,71,79,78,65,76,95,80,65,84,72,95,65,67,82,79,83,83,95,70,79,85,82,95,82,79,87,83,95,68,79,87,78,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[0,17,34,51]}, attempts: 5, diff: 4 },
      { title: 'SEQ BACKWARDS', desc: 'Corrupt 40, 30, 20, 10, 0 in order', hint: 'five bytes counting by tens, but run the countdown backwards — start at forty, end at zero.', data: [82,69,86,69,82,83,69,95,83,69,81,85,69,78,67,69,95,83,84,65,82,84,73,78,71,95,70,82,79,77,95,84,72,69,95,69,78,68,95,71,79,73,78,71,95,66,65,67,75,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[40,30,20,10,0]}, attempts: 5, diff: 4 },
      { title: 'SEQ MIRROR', desc: 'Corrupt 0, 63, 1, 62, 2, 61 in order', hint: 'bounce between the extremes: first byte, last byte, second byte, second-to-last... three pairs.', data: [66,79,85,78,67,69,95,66,69,84,87,69,69,78,95,84,72,69,95,83,84,65,82,84,95,65,78,68,95,69,78,68,95,73,78,95,90,73,71,90,65,71,95,79,82,68,69,82,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[0,63,1,62,2,61]}, attempts: 6, diff: 5 },
      { title: 'SEQ + MINE', desc: 'Corrupt 5, 20, 35, 50 in order. Mines at 12 and 42!', hint: 'five bytes at intervals of ten from five. hidden dangers lurk between them — stay on target.', data: [78,65,86,73,71,65,84,69,95,84,72,69,95,77,73,78,69,70,73,69,76,68,95,73,78,95,84,72,69,95,67,79,82,82,69,67,84,95,83,69,81,85,69,78,67,69,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[5,20,35,50]}, special: [0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 5 },
      { title: 'SEQ + SHIELD', desc: 'Corrupt 3, 15, 27, 39, 51 in order. Offset 15 is SHIELDED!', hint: 'five bytes at intervals of twelve from three, but one is shielded. skip it, corrupt the other four.', data: [83,79,77,69,95,66,89,84,69,83,95,65,82,69,95,80,82,79,84,69,67,84,69,68,95,69,86,69,78,95,73,78,95,83,69,81,85,69,78,67,69,95,77,79,68,69,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_skip","offsets":[3,15,27,39,51],"skip":[15]}, special: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 5 },
      { title: 'SEQ + GOLD', desc: 'Corrupt 8, 16, 24, 32 in order. Gold at 24 for bonus!', hint: 'four bytes at intervals of eight from eight. one of them gleams gold — hit it for bonus.', data: [83,69,81,85,69,78,67,69,95,87,73,84,72,95,65,95,71,79,76,68,69,78,95,79,80,80,79,82,84,85,78,73,84,89,95,77,73,68,87,65,89,95,84,72,82,79,85,71,72,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[8,16,24,32]}, special: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 4 },
      { title: 'SEQ + CHAIN', desc: 'Corrupt 10 in sequence - chain will auto-corrupt 11!', hint: 'corrupt the chain trigger at ten, then continue to thirty and fifty. the chain does the rest.', data: [84,82,73,71,71,69,82,95,65,95,67,72,65,73,78,95,82,69,65,67,84,73,79,78,95,65,84,95,84,72,69,95,82,73,71,72,84,95,77,79,77,69,78,84,95,72,69,82,69,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[10,30,50]}, special: [0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 4 },
      { title: 'SEQ + HEAL', desc: 'Corrupt 5, 25, 45 in order. Heal bytes available at 15, 35.', hint: 'three bytes at intervals of twenty from five. healing stations nearby can fix any wounds you cause.', data: [72,69,65,76,95,66,69,84,87,69,69,78,245,83,84,69,80,83,95,79,70,95,89,79,85,82,95,67,79,82,82,85,250,84,73,79,78,95,83,69,81,85,69,78,67,69,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [72,69,65,76,95,66,69,84,87,69,69,78,95,83,84,69,80,83,95,79,70,95,89,79,85,82,95,67,79,82,82,85,80,84,73,79,78,95,83,69,81,85,69,78,67,69,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[5,25,45]}, special: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 6, diff: 5 },
      { title: 'SEQ SCATTER', desc: 'Corrupt 2, 18, 34, 50 in order (scattered)', hint: 'four bytes spread wide: two, eighteen, thirty-four, fifty. ascending order through the wilderness.', data: [83,67,65,84,84,69,82,69,68,95,83,69,81,85,69,78,67,69,95,84,65,82,71,69,84,83,95,83,80,65,78,78,73,78,71,95,84,72,69,95,87,72,79,76,69,95,70,73,76,69,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[2,18,34,50]}, attempts: 5, diff: 4 },
      { title: 'ASCENDING', desc: 'Make bytes 0-7 read 10, 20, 30, 40, 50, 60, 70, 80 in hex', hint: 'each byte exactly 10 more than the last, starting at 0x10', data: pad('CREATE_AN_ASCENDING_SEQUENCE_OF_TEN_ACROSS_EIGHT'), goal: { type: 'value_target', targets: { 0: 0x10, 1: 0x20, 2: 0x30, 3: 0x40, 4: 0x50, 5: 0x60, 6: 0x70, 7: 0x80 } }, attempts: 8, diff: 5 },
      { title: 'SEQ ZIGZAG', desc: 'Corrupt 0, 16, 1, 17, 2, 18 in order', hint: 'start top-left, drop one row, back to start of that row, drop again. a zigzag path.', data: [90,73,71,90,65,71,95,80,65,84,84,69,82,78,95,66,69,84,87,69,69,78,95,65,68,74,65,67,69,78,84,95,82,79,87,83,95,79,70,95,66,89,84,69,83,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[0,16,1,17,2,18]}, attempts: 5, diff: 5 },
      { title: 'SEQ FAKE MINE', desc: 'Corrupt 15, 35, 55 in order. Fake mines at 20 and 40!', hint: 'three bytes at intervals of twenty from fifteen. some look dangerous but are harmless decoys.', data: [70,65,75,69,95,77,73,78,69,83,95,65,82,69,95,74,85,83,84,95,66,65,73,84,95,75,69,69,80,95,89,79,85,82,95,83,69,81,85,69,78,67,69,95,71,79,73,78,71,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[15,35,55]}, special: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 4 },
      { title: 'SEQ + RESTORE', desc: 'Restore bytes 4, 12, 20 then corrupt 40, 50 in order', hint: 'first heal three wounded bytes, then corrupt two fresh ones at forty and fifty.', data: [77,73,88,95,248,69,83,84,79,82,69,95,235,78,68,95,67,79,82,82,255,80,84,95,73,78,95,65,95,83,73,78,71,76,69,95,83,69,81,85,69,78,67,69,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [77,73,88,95,82,69,83,84,79,82,69,95,65,78,68,95,67,79,82,82,85,80,84,95,73,78,95,65,95,83,73,78,71,76,69,95,83,69,81,85,69,78,67,69,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_mixed","restore":[4,12,20],"corrupt":[40,50]}, attempts: 6, diff: 5 },
      { title: 'SEQ EXACTLY', desc: 'Corrupt exactly 4 bytes in sequence: 7, 21, 35, 49', hint: 'four bytes at intervals of fourteen from seven. no collateral damage allowed.', data: [69,88,65,67,84,76,89,95,70,79,85,82,95,66,89,84,69,83,95,73,78,95,83,69,81,85,69,78,67,69,95,78,79,95,77,79,82,69,95,78,79,95,76,69,83,83,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[7,21,35,49],"exact":true}, attempts: 4, diff: 4 },
      { title: 'SEQ MIRROR II', desc: 'Corrupt 0, 63, 15, 48, 31, 32 in order', hint: 'extreme bounce: far left, far right, then a pair closer to center, then the innermost pair.', data: [67,79,77,80,76,69,88,95,77,73,82,82,79,82,95,83,69,81,85,69,78,67,69,95,66,79,85,78,67,73,78,71,95,65,67,82,79,83,83,95,84,72,69,95,70,73,76,69,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[0,63,15,48,31,32]}, attempts: 6, diff: 5 },
      { title: 'SEQ + KEY', desc: 'KEY at offset 8. Corrupt key first, then 20, 40 in order', hint: 'unlock with the key at eight, then strike at twenty and forty in order.', data: [85,78,76,79,67,75,95,84,72,69,95,75,69,89,95,70,73,82,83,84,95,84,72,69,78,95,70,79,76,76,79,87,95,84,72,69,95,83,69,81,85,69,78,67,69,95,80,65,84,72,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[8,20,40]}, special: [0,0,0,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 5, diff: 4 },
      { title: 'SEQ SPIRAL', desc: 'Corrupt 0, 16, 32, 48, 49, 33, 17, 1 in order', hint: 'go straight down the first column, then come back up the second column.', data: [83,80,73,82,65,76,95,80,65,84,84,69,82,78,95,68,79,87,78,95,79,78,69,95,83,73,68,69,95,65,78,68,95,66,65,67,75,95,85,80,95,84,72,69,95,79,84,72,69,82,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[0,16,32,48,49,33,17,1]}, attempts: 6, diff: 5 },
      { title: 'SEQ STAR', desc: 'Corrupt 32, 0, 32+16, 0+16, 32-16, 0-16... center then edges', hint: 'start at center, then hit the four edges, then the four midpoints. radiate outward.', data: [83,84,65,82,84,95,65,84,95,84,72,69,95,67,69,78,84,69,82,95,65,78,68,95,82,65,68,73,65,84,69,95,79,85,84,87,65,82,68,95,73,78,95,83,69,81,85,69,78,67,69,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[32,0,16,48,8,24,40,56]}, attempts: 6, diff: 5 },
      { title: 'SEQ + MINEFIELD', desc: 'Corrupt 5, 15, 25, 35, 45 in order. 3 hidden mines!', hint: 'five bytes at intervals of ten from five, through a dense minefield. precision required.', data: [68,69,78,83,69,95,77,73,78,69,70,73,69,76,68,95,87,73,84,72,95,70,73,86,69,95,83,69,81,85,69,78,67,69,95,84,65,82,71,69,84,83,95,84,79,95,72,73,84,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[5,15,25,35,45]}, special: [0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,7,0,0,0,0,7,0,0,0,0,0,0,0,0], attempts: 5, diff: 5 },
      { title: 'PALINDROME', desc: 'Make bytes 0-7 read 01 02 03 04 04 03 02 01 (forwards = backwards)', hint: 'a palindrome in hex — mirror the values around the center point', data: pad('CREATE_A_HEX_PALINDROME_ACROSS_THE_FIRST_EIGHT_BYTES'), goal: { type: 'value_target', targets: { 0: 0x01, 1: 0x02, 2: 0x03, 3: 0x04, 4: 0x04, 5: 0x03, 6: 0x02, 7: 0x01 } }, attempts: 8, diff: 5 },
      { title: 'SEQ + ECHO', desc: 'Corrupt 0,1,2,3 in sequence then bytes 4-7 must echo them', hint: 'corrupt four consecutive bytes from zero, then their echo must match four bytes later.', data: [67,79,82,82,85,80,84,95,73,78,95,83,69,81,85,69,78,67,69,95,65,78,68,95,67,82,69,65,84,69,95,65,78,95,69,67,72,79,95,80,65,84,84,69,82,78,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_echo","offsets":[0,1,2,3],"echoStart":4}, attempts: 5, diff: 5 },
      { title: 'SEQ PRIME', desc: 'Corrupt offsets 2, 3, 5, 7, 11, 13, 17, 19 in order', hint: 'the prime numbers from 2 to 19, in ascending order. eight primes to corrupt.', data: [80,82,73,77,69,95,78,85,77,66,69,82,95,79,70,70,83,69,84,83,95,67,79,82,82,85,80,84,69,68,95,73,78,95,65,83,67,69,78,68,73,78,71,95,79,82,68,69,82,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence","offsets":[2,3,5,7,11,13,17,19]}, attempts: 6, diff: 5 },
      { title: 'VALUE TARGET', desc: 'Set bytes 0-3 to exactly 41 42 43 44', hint: 'spell the first four letters of the alphabet in ASCII hex values.', data: [83,69,84,95,84,72,69,83,69,95,66,89,84,69,83,95,84,79,95,84,72,69,95,69,88,65,67,84,95,86,65,76,85,69,83,95,83,80,69,67,73,70,73,69,68,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":65,"1":66,"2":67,"3":68}}, attempts: 8, diff: 4, milestone: 'value_target' },
      { title: 'VT HEX', desc: 'Set bytes 0-5 to 48 45 58 43 48 41 (HEXCHA)', hint: 'spell the game name (6 letters) in ASCII hex, byte by byte.', data: [83,80,69,76,76,95,79,85,84,95,84,72,69,95,87,79,82,68,95,72,69,88,67,72,65,95,73,78,95,69,88,65,67,84,95,72,69,88,95,86,65,76,85,69,83,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":72,"1":69,"2":88,"3":67,"4":72,"5":65}}, attempts: 8, diff: 4 },
      { title: 'BIT FLIP', desc: 'Flip exactly ONE bit in each of bytes 0-3', hint: 'each byte must differ from original by exactly one bit — hamming distance of 1', data: pad('FLIP_EXACTLY_ONE_BIT_IN_EACH_OF_THE_FIRST_FOUR'), goal: { type: 'bit_distance', offsets: [0, 1, 2, 3], distance: 1 }, attempts: 6, diff: 5 },
      { title: 'INVERTED BITS', desc: 'Bitwise NOT the first 4 bytes (flip every single bit)', hint: 'invert every bit — 01 becomes FE, FF becomes 00, the exact opposite', data: pad('INVERT_EVERY_SINGLE_BIT_IN_THE_FIRST_FOUR_BYTES'), goal: { type: 'bit_invert', offsets: [0, 1, 2, 3] }, attempts: 6, diff: 4 },
      { title: 'VT COUNT', desc: 'Set bytes 0-9 to 00 01 02 03 04 05 06 07 08 09', hint: 'count from zero to nine, each byte holding its own index as its value.', data: [67,79,85,78,84,95,70,82,79,77,95,90,69,82,79,95,84,79,95,78,73,78,69,95,73,78,95,72,69,88,73,68,69,67,73,77,65,76,95,86,65,76,85,69,83,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":0,"1":1,"2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9}}, attempts: 8, diff: 5 },
      { title: 'VT SEQ + VALUE', desc: 'Set byte 5 to AA, then byte 15 to BB, then byte 25 to CC - IN ORDER', hint: 'three values set in order: AA at five, BB at fifteen, CC at twenty-five.', data: [83,69,81,85,69,78,67,69,95,65,78,68,95,86,65,76,85,69,95,84,65,82,71,69,84,95,67,79,77,66,73,78,69,68,95,73,78,95,79,78,69,95,80,85,90,90,76,69,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_value","steps":[{"offset":5,"value":170},{"offset":15,"value":187},{"offset":25,"value":204}]}, attempts: 8, diff: 5 },
      { title: 'VT ASCII', desc: 'Set bytes 0-4 to 48 65 6C 6C 6F (Hello)', hint: 'spell Hello in ASCII hex across the first five bytes.', data: [84,89,80,69,95,84,72,69,95,87,79,82,68,95,72,69,76,76,79,95,65,83,95,72,69,88,95,86,65,76,85,69,83,95,73,78,95,84,72,69,95,66,89,84,69,83,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":72,"1":101,"2":108,"3":108,"4":111}}, attempts: 8, diff: 4 },
      { title: 'VT ALTERNATE', desc: 'Set bytes 0-7 to AA 00 AA 00 AA 00 AA 00', hint: 'AA and 00 repeating across eight bytes. a binary heartbeat.', data: [65,76,84,69,82,78,65,84,73,78,71,95,80,65,84,84,69,82,78,95,79,70,95,65,65,95,65,78,68,95,90,69,82,79,95,65,67,82,79,83,83,95,66,89,84,69,83,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":170,"1":0,"2":170,"3":0,"4":170,"5":0,"6":170,"7":0}}, attempts: 8, diff: 5 },
      { title: 'VT + MINE', desc: 'Set bytes 0-3 to DE AD BE EF. Mine at offset 2!', hint: 'set the first four bytes to the deadbeef pattern — but one position is booby-trapped.', data: [86,65,76,85,69,95,84,65,82,71,69,84,95,87,73,84,72,95,65,95,68,65,78,71,69,82,79,85,83,95,77,73,78,69,95,73,78,95,84,72,69,95,87,65,89,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":222,"1":173,"2":190,"3":239}}, special: [0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 5 },
      { title: 'VT + SHIELD', desc: 'Set bytes 0-5 to 01 02 03 04 05 06. Byte 3 is SHIELDED!', hint: 'set six consecutive bytes to 01-06, but one is shielded and must be skipped.', data: [83,79,77,69,95,66,89,84,69,83,95,65,82,69,95,73,77,77,85,78,69,95,84,79,95,89,79,85,82,95,86,65,76,85,69,95,84,65,82,71,69,84,95,67,79,77,77,65,78,68,83,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target_skip","targets":{"0":1,"1":2,"2":3,"3":4,"4":5,"5":6},"skip":[3]}, special: [0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 5 },
      { title: 'VT + SEQ', desc: 'Set byte 10 to 77, byte 30 to 88, byte 50 to 99 - IN ORDER', hint: 'set AA at ten, BB at thirty, CC at fifty — in that specific order.', data: [84,72,82,69,69,95,86,65,76,85,69,95,84,65,82,71,69,84,83,95,77,85,83,84,95,66,69,95,83,69,84,95,73,78,95,83,69,81,85,69,78,67,69,95,79,82,68,69,82,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_value","steps":[{"offset":10,"value":119},{"offset":30,"value":136},{"offset":50,"value":153}]}, attempts: 8, diff: 5 },
      { title: 'HAMMING', desc: 'Make each of bytes 0-7 differ by exactly 2 bits from original', hint: 'hamming distance of 2 — flip exactly two bits in each of the first eight bytes', data: pad('ACHIEVE_A_HAMMING_DISTANCE_OF_TWO_FOR_EACH_BYTE'), goal: { type: 'bit_distance', offsets: [0, 1, 2, 3, 4, 5, 6, 7], distance: 2 }, attempts: 8, diff: 5 },
      { title: 'VT PATTERN', desc: 'Set bytes 0-7 to 01 00 10 00 01 00 10 00', hint: 'create a pattern that looks like binary digits: 01, 00, 10, 00, 01, 00, 10, 00.', data: [65,95,66,73,78,65,82,89,95,76,79,79,75,73,78,71,95,80,65,84,84,69,82,78,95,65,67,82,79,83,83,95,84,72,69,95,70,73,82,83,84,95,69,73,71,72,84,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":1,"1":0,"2":16,"3":0,"4":1,"5":0,"6":16,"7":0}}, attempts: 8, diff: 5 },
      { title: 'VT + GOLD', desc: 'Set bytes 0-3 to CA FE BA BE. Gold at offset 1!', hint: 'set the first four bytes to the cafe babe pattern — one position pays bonus.', data: [86,65,76,85,69,95,84,65,82,71,69,84,95,87,73,84,72,95,65,95,71,79,76,68,69,78,95,66,89,84,69,95,71,73,86,73,78,71,95,66,79,78,85,83,95,83,84,65,82,83,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":202,"1":254,"2":186,"3":190}}, special: [0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 4 },
      { title: 'VT + KEY', desc: 'KEY at 0. Unlock it first, then set bytes 10-13 to 41 42 43 44', hint: 'unlock the key at position zero first, then set positions 10-13 to ABCD in hex.', data: [85,78,76,79,67,75,95,84,72,69,95,75,69,89,95,84,72,69,78,95,83,69,84,95,84,72,69,95,84,65,82,71,69,84,95,86,65,76,85,69,83,95,65,70,84,69,82,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"10":65,"11":66,"12":67,"13":68}}, special: [6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 5 },
      { title: 'VT + RESTORE', desc: 'Restore bytes 0,4,8 then set bytes 20-23 to FF FF FF FF', hint: 'heal three wounded bytes at the start, then set positions 20-23 to all-ones (FF).', data: [248,69,83,84,229,82,69,95,254,72,69,78,95,83,69,84,95,84,72,69,83,69,95,66,89,84,69,83,95,84,79,95,65,76,76,95,79,78,69,83,95,78,79,87,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], cleanData: [82,69,83,84,79,82,69,95,84,72,69,78,95,83,69,84,95,84,72,69,83,69,95,66,89,84,69,83,95,84,79,95,65,76,76,95,79,78,69,83,95,78,79,87,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"restore_and_value","restore":[0,4,8],"targets":{"20":255,"21":255,"22":255,"23":255}}, attempts: 8, diff: 5 },
      { title: 'VT DECREASING', desc: 'Set bytes 0-7 to 08 07 06 05 04 03 02 01', hint: 'count down from 8 to 1 across the first eight bytes.', data: [67,79,85,78,84,68,79,87,78,95,86,65,76,85,69,83,95,70,82,79,77,95,69,73,71,72,84,95,84,79,95,79,78,69,95,73,78,95,84,72,69,95,66,89,84,69,83,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":8,"1":7,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1}}, attempts: 8, diff: 5 },
      { title: 'VT + CHAIN', desc: 'CHAIN at 5. Corrupt it to trigger chain, then set byte 20 to 42', hint: 'trigger the chain at position five, then set position twenty to 42 (the answer).', data: [67,72,65,73,78,95,82,69,65,67,84,73,79,78,95,84,72,69,78,95,83,69,84,95,84,72,69,95,84,65,82,71,69,84,95,86,65,76,85,69,95,65,70,84,69,82,87,65,82,68,83,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"20":66}}, special: [0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 5 },
      { title: 'VT + SEQ WIDE', desc: 'Set byte 0 to FF, byte 32 to 00, byte 63 to 80 - IN ORDER', hint: 'FF at zero, 00 at center, 80 at the very last byte — in that order.', data: [87,73,68,69,95,83,69,81,85,69,78,67,69,95,86,65,76,85,69,95,84,65,82,71,69,84,83,95,65,67,82,79,83,83,95,84,72,69,95,87,72,79,76,69,95,70,73,76,69,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_value","steps":[{"offset":0,"value":255},{"offset":32,"value":0},{"offset":63,"value":128}]}, attempts: 8, diff: 5 },
      { title: 'VT HEX SPELL', desc: 'Set bytes 0-6 to 47 4F 4F 42 59 21 00 (GOOBY!)', hint: 'spell GOOBY! in ASCII hex across seven bytes (include the exclamation).', data: [83,80,69,76,76,95,84,72,69,95,83,65,67,82,69,68,95,87,79,82,68,95,71,79,79,66,89,95,73,78,95,72,69,88,73,68,69,67,73,77,65,76,95,86,65,76,85,69,83,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":71,"1":79,"2":79,"3":66,"4":89,"5":33,"6":0}}, attempts: 8, diff: 5 },
      { title: 'VT + MINEFIELD', desc: 'Set bytes 0-5 to 01 02 03 04 05 06. Mines at 2 and 4!', hint: 'set bytes 0-5 to values 01-06, but mines and decoys lurk nearby.', data: [86,65,76,85,69,95,84,65,82,71,69,84,95,80,65,84,72,95,84,72,82,79,85,71,72,95,65,95,68,65,78,71,69,82,79,85,83,95,77,73,78,69,70,73,69,76,68,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":1,"1":2,"2":3,"3":4,"4":5,"5":6}}, special: [0,0,1,0,1,0,0,0,7,0,0,0,7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 6 },
      { title: 'VT + ALL', desc: 'Key at 0, gold at 3, sequence+value: set 10ΓåÆAA, 20ΓåÆBB, 30ΓåÆCC', hint: 'combine everything: unlock key, dodge mines, then set AA, BB, CC at 10, 20, 30 in order.', data: [69,86,69,82,89,95,77,69,67,72,65,78,73,67,95,67,79,77,66,73,78,69,68,95,73,78,84,79,95,79,78,69,95,70,73,78,65,76,95,67,72,65,76,76,69,78,71,69,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"sequence_value","steps":[{"offset":10,"value":170},{"offset":20,"value":187},{"offset":30,"value":204}]}, special: [6,0,0,4,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], attempts: 8, diff: 6 },
      { title: 'VT + ECHO', desc: 'Set bytes 0-3 to DE AD BE EF, bytes 4-7 must echo', hint: 'set the first four bytes to DEAD BEEF, then bytes 4-7 must perfectly mirror them.', data: [86,65,76,85,69,95,84,65,82,71,69,84,95,84,72,65,84,95,67,82,69,65,84,69,83,95,65,78,95,69,67,72,79,95,80,65,84,84,69,82,78,95,65,70,84,69,82,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_echo","targets":{"0":222,"1":173,"2":190,"3":239},"echoStart":4}, attempts: 8, diff: 5 },
      { title: 'VT BINARY', desc: 'Set bytes 0-7 to 00 01 00 10 00 01 00 11', hint: 'create a pattern that looks like it could be binary digits written in hex.', data: [83,69,84,95,84,72,69,95,66,89,84,69,83,95,84,79,95,76,79,79,75,95,76,73,75,69,95,66,73,78,65,82,89,95,68,73,71,73,84,95,80,65,84,84,69,82,78,83,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63], goal: {"type":"value_target","targets":{"0":0,"1":1,"2":0,"3":16,"4":0,"5":1,"6":0,"7":17}}, attempts: 8, diff: 5 },
      {
        title: 'BINARY GATE',
        desc: 'BINARY MODE! Set bytes 0-7 to 01001000 01000101 01001100 01001100 01001111 (HELLO)',
        hint: 'binary mode! spell HELLO using binary values for each ASCII letter.',
        data: pad('BINARY_MODE_ACTIVATED_WELCOME_TO_THE_REAL_CHAOS'),
        goal: { type: 'value_target', targets: { 0: 0x48, 1: 0x45, 2: 0x4C, 3: 0x4C, 4: 0x4F } },
        attempts: 8, diff: 5,
        binary: true,
        milestone: 'binary',
      },
      {
        title: 'FINAL COUNTDOWN',
        desc: 'Corrupt bytes 63, 62, 61, 60, 59 in that exact reverse order',
        hint: 'the last five bytes, but count backwards: 63, 62, 61, 60, 59.',
        data: pad('COUNT_DOWN_FROM_THE_LAST_BYTE_IN_REVERSE_SEQUENCE'),
        goal: { type: 'sequence', offsets: [63, 62, 61, 60, 59] },
        attempts: 5, diff: 4,
      },
      {
        title: '???',
        desc: 'a before c but b after e before FF and 0C',
        hint: 'the riddle speaks in byte truths. decode its meaning. what is before what, what comes after FF, what lurks at 0C. the answer is written in the language of hex... and binary.',
        data: pad('????????????????????????????????????????????????????????????????'),
        goal: { type: 'riddle' },
        attempts: 99,
        diff: 5,
        binary: true,
        milestone: 'riddle',
      },
      // ═══════════════════════════════════════
      // CHAPTER 2: GRAPH CODING (director graph)
      // ═══════════════════════════════════════
      {
        title: 'C2: TRIGGER',
        desc: 'Link Button → Enable. Drag from Button output to Enable input.',
        hint: 'a Button node fires OnInteract, connected to Enable node. drag from the right dot of Button to the left dot of Enable.',
        data: pad('LINK_BUTTON_TO_ENABLE_IN_THE_DIRECTOR_GRAPH'),
        goal: { type: 'graph' },
        graph: {
          nodes: [
            { id: 'n1', type: 'Button' },
            { id: 'n2', type: 'Enable' },
          ],
          links: [
            { from: 'n1', to: 'n2', fromPort: 'OnInteract', toPort: 'Toggle' },
          ],
        },
        attempts: 5, diff: 3,
        chapter: 2,
        isGraph: true,
      },
      {
        title: 'C2: CHAIN',
        desc: 'Link Startup → WriteBool → ReadBool. Three nodes, two links.',
        hint: 'Startup fires Repeat, connect it to WriteBool Input. Then connect WriteBool to ReadBool Input.',
        data: pad('THREE_NODE_CHAIN_STARTUP_WRITEBOOL_READBOOL'),
        goal: { type: 'graph' },
        graph: {
          nodes: [
            { id: 'n1', type: 'Startup' },
            { id: 'n2', type: 'WriteBool' },
            { id: 'n3', type: 'ReadBool' },
          ],
          links: [
            { from: 'n1', to: 'n2', fromPort: 'Repeat', toPort: 'Input' },
            { from: 'n2', to: 'n3', fromPort: '', toPort: 'Input' },
          ],
        },
        attempts: 5, diff: 4,
        chapter: 2,
        isGraph: true,
      },
      {
        title: 'C2: PARALLEL',
        desc: 'One Button connects to BOTH Play and Enable. Two links from one source.',
        hint: 'drag from Button output to Play input, then from Button output to Enable input. parallel branches.',
        data: pad('ONE_BUTTON_BRANCHES_TO_PLAY_AND_ENABLE_PARALLEL'),
        goal: { type: 'graph' },
        graph: {
          nodes: [
            { id: 'n1', type: 'Button' },
            { id: 'n2', type: 'Play' },
            { id: 'n3', type: 'Enable' },
          ],
          links: [
            { from: 'n1', to: 'n2', fromPort: 'OnInteract', toPort: 'Input' },
            { from: 'n1', to: 'n3', fromPort: 'OnInteract', toPort: 'Toggle' },
          ],
        },
        attempts: 5, diff: 4,
        chapter: 2,
        isGraph: true,
      },
      {
        title: 'C2: LOOP',
        desc: 'Once → Enable → back to Once. A feedback loop of two links.',
        hint: 'connect Once Repeat to Enable Toggle, then connect Enable back to Once. wait, Enable has no output — use Play instead: Once → Play → Enable.',
        data: pad('FEEDBACK_LOOP_ONCE_ENABLE_PLAY_IN_GRAPH'),
        goal: { type: 'graph' },
        graph: {
          nodes: [
            { id: 'n1', type: 'Once' },
            { id: 'n2', type: 'Play' },
            { id: 'n3', type: 'Enable' },
          ],
          links: [
            { from: 'n1', to: 'n2', fromPort: 'Repeat', toPort: 'Input' },
            { from: 'n2', to: 'n3', fromPort: '', toPort: 'Toggle' },
          ],
        },
        attempts: 5, diff: 4,
        chapter: 2,
        isGraph: true,
      },
      {
        title: 'C2: FULL GRAPH',
        desc: 'Build the complete graph: Button→Play, Startup→WriteBool, ReadBool→Disable.',
        hint: 'three independent links. Button OnInteract to Play Input. Startup Repeat to WriteBool Input. ReadBool True to Disable Toggle.',
        data: pad('THREE_COMPLETE_LINKS_IN_THE_DIRECTOR_GRAPH'),
        goal: { type: 'graph' },
        graph: {
          nodes: [
            { id: 'n1', type: 'Button' },
            { id: 'n2', type: 'Play' },
            { id: 'n3', type: 'Startup' },
            { id: 'n4', type: 'WriteBool' },
            { id: 'n5', type: 'ReadBool' },
            { id: 'n6', type: 'Disable' },
          ],
          links: [
            { from: 'n1', to: 'n2', fromPort: 'OnInteract', toPort: 'Input' },
            { from: 'n3', to: 'n4', fromPort: 'Repeat', toPort: 'Input' },
            { from: 'n5', to: 'n6', fromPort: 'True', toPort: 'Toggle' },
          ],
        },
        attempts: 8, diff: 5,
        chapter: 2,
        isGraph: true,
      },
    ];
  },

  showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    this.screen = id;
    Sfx.navigate();
    if (id === 'title-screen') this.updateMenu();
  },

  updateMenu() {
    const done = this.completed.filter(Boolean).length;
    document.getElementById('puzzle-progress').textContent = `${done}/${this.puzzles.length} complete`;
    document.getElementById('ach-progress').textContent = `${this.achievements.size} unlocked`;
    const coinEl = document.getElementById('coin-display');
    if (coinEl) coinEl.textContent = `${this.coins} coins`;
    const lvlEl = document.getElementById('level-display');
    if (lvlEl) lvlEl.textContent = `LEVEL ${this.level} — ${this.xp}/${this.xpForLevel(this.level)} XP`;
    const btn = document.getElementById('freeroam-btn');
    if (done === 8) {
      btn.classList.remove('locked');
      document.getElementById('freeroam-hint').textContent = 'all puzzles solved!';
    }
  },

  // ---- TUTORIAL ----
  startTutorial() {
    this.tutStep = 0;
    this.renderTutorial();
    this.showScreen('tutorial-screen');
  },
  renderTutorial() {
    document.getElementById('tutorial-text').innerHTML = this.tutorial[this.tutStep];
    document.getElementById('tutorial-progress').textContent = 
      `step ${this.tutStep + 1} / ${this.tutorial.length}`;
    document.getElementById('tut-back').style.visibility = this.tutStep === 0 ? 'hidden' : 'visible';
    document.getElementById('tut-next').textContent = 
      this.tutStep === this.tutorial.length - 1 ? '[ FINISH ]' : '[ NEXT ]';
  },
  tutBack() { if (this.tutStep > 0) { this.tutStep--; this.renderTutorial(); Sfx.navigate(); } },
  tutNext() {
    if (this.tutStep < this.tutorial.length - 1) { this.tutStep++; this.renderTutorial(); Sfx.navigate(); }
    else { this.showScreen('title-screen'); this.unlockAchievement('tutorial', 'Curious Student'); }
  },

  // ---- PUZZLE SELECT ----
  showPuzzles() {
    const grid = document.getElementById('puzzle-grid');
    grid.innerHTML = '';
    this.puzzles.forEach((p, i) => {
      const unlocked = i === 0 || this.completed[i - 1];
      const card = document.createElement('div');
      card.className = 'puzzle-card' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="num">${unlocked ? (i + 1) : '???'}</div>
        <div class="stars">${'★'.repeat(this.stars[i])}${'☆'.repeat(3 - this.stars[i])}</div>
        <div class="diff">${'●'.repeat(p.diff)}</div>
        <div class="title">${unlocked ? p.title : 'LOCKED'}</div>
      `;
      if (unlocked) card.onclick = () => { Sfx.click(); if (p.isGraph) this.startGraphPuzzle(i); else this.startPuzzle(i); };
      grid.appendChild(card);
    });
    this.showScreen('puzzle-screen');
  },

  getByteStyle(pos) {
    const t = this.specialBytes[pos] || 0;
    switch(t) {
      case 1: return { color: 'var(--red)', bg: 'rgba(255,68,68,0.15)', label: '💣' };
      case 2: return { color: '#ff69b4', bg: 'rgba(255,105,180,0.1)', label: '💔' };
      case 3: return { color: 'var(--purple)', bg: 'rgba(170,68,255,0.1)', label: '🛡️' };
      case 4: return { color: 'var(--yellow)', bg: 'rgba(255,204,68,0.15)', label: '✨' };
      case 5: return { color: 'var(--orange)', bg: 'rgba(255,136,68,0.1)', label: '⚡' };
      case 6: return { color: 'var(--blue)', bg: 'rgba(68,136,255,0.15)', label: '🔑' };
      case 7: return { color: 'var(--red)', bg: 'rgba(255,68,68,0.15)', label: '💣' };
      case 8: return { color: 'var(--green)', bg: 'rgba(68,255,136,0.1)', label: '💚' };
      default: return null;
    }
  },

  handleByteCorrupt(pos) {
    const t = this.specialBytes[pos] || 0;
    const puzzle = this.puzzles[this.current];
    const isRestore = !!puzzle.cleanData;
    
    // Track sequence
    if (!this.sequenceLog) this.sequenceLog = [];
    this.sequenceLog.push(pos);
    
    // For restore puzzles: double-click restores the byte
    if (isRestore) {
      if (this.original[pos] === this.corrupted[pos]) {
        this.setStatus('this byte is already clean!', false);
        Sfx.click();
        return false;
      }
      this.corrupted[pos] = this.original[pos];
      Sfx.success();
      const diff = this.getDiff();
      this.setStatus(`restored byte 0x${pos.toString(16)} - ${diff.length} corrupted remain`, false);
      return true;
    }
    
    if (t === 3) { this.setStatus('this byte is SHIELDED - cannot corrupt!', true); Sfx.fail(); return false; }
    if (t === 6 && !this.keyUnlocked) { this.setStatus('find and corrupt the KEY byte first!', true); Sfx.fail(); return false; }
    if (t === 6) { this.keyUnlocked = true; this.setStatus('KEY corrupted! all bytes unlocked!', false); Sfx.success(); }
    if (t === 1) {
      this.mineHit = true;
      this.corrupted[pos] = (this.original[pos] + 1) % 256;
      Sfx.fail();
      this.setStatus('BOOM! you hit a MINE byte!', true);
      this.triggerExplosion(pos);
      return true;
    }
    if (t === 7) { this.setStatus('that was a FAKE mine - safe!', false); Sfx.click(); }
    if (t === 2) { this.starPenalty++; this.setStatus('STAR PENALTY byte! -1 star at end', true); Sfx.fail(); }
    if (t === 4) { this.setStatus('GOLD byte! bonus star earned!', false); Sfx.success(); }
    if (t === 5) {
      const nb = pos + 1;
      if (nb < this.corrupted.length && (this.specialBytes[nb] || 0) !== 3) {
        this.corrupted[nb] = (this.original[nb] + 1) % 256;
        this.setStatus(`CHAIN! corrupted neighbor 0x${nb.toString(16)}!`, false);
        Sfx.corrupt();
      }
    }
    if (t === 8) {
      const g = this.puzzles[this.current].goal;
      let target = -1;
      if (g.type === 'field_hospital' && g.wounded) {
        target = g.wounded.find(w => this.original[w] !== this.corrupted[w]);
      }
      if (target === -1 || target === undefined) {
        const changed = this.getDiff().filter(d => d !== pos);
        if (changed.length > 0) target = changed[Math.floor(Math.random() * changed.length)];
      }
      if (target >= 0 && target !== undefined) {
        this.corrupted[target] = this.original[target];
        this.setStatus(`HEAL! byte 0x${target.toString(16)} restored!`, false);
        Sfx.success();
      } else {
        this.setStatus('HEAL byte corrupted, but nothing to heal', false);
      }
    }
    this.corrupted[pos] = (this.original[pos] + 1) % 256;
    return true;
  },

  triggerExplosion(pos) {
    // Screen shake
    const game = document.getElementById('game-screen');
    game.style.animation = 'none';
    game.offsetHeight; // reflow
    game.style.animation = 'shake 0.5s ease-in-out';
    
    // Red flash overlay
    const flash = document.createElement('div');
    flash.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;
      background:rgba(255,0,0,0.6);z-index:999;pointer-events:none;
      animation:flashout 0.8s ease-out forwards`;
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 800);
    
    // Big explosion sound
    Sfx.beep(80, 0.5, 'sawtooth', 0.3);
    setTimeout(() => Sfx.beep(60, 0.4, 'square', 0.25), 100);
    
    // Game over after short delay
    setTimeout(() => {
      this.showResult(false, 0);
      document.getElementById('result-title').textContent = 'BOOM!';
      document.getElementById('result-msg').textContent = 'you stepped on a mine byte. the chaos consumed you.';
    }, 600);
  },

  updateTimerDisplay() {
    const el = document.getElementById('game-timer');
    if (!el) return;
    const m = Math.floor(this.puzzleTimer / 60);
    const s = this.puzzleTimer % 60;
    el.textContent = `${m}:${s.toString().padStart(2, '0')}`;
    // Speed bonus indicator
    const p = this.puzzles[this.current];
    const par = p.diff * 15; // par time = difficulty * 15 seconds
    if (this.puzzleTimer > par * 2) el.style.color = 'var(--red)';
    else if (this.puzzleTimer > par) el.style.color = 'var(--orange)';
    else el.style.color = 'var(--green)';
  },

  addCombo() {
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboMultiplier = 1 + Math.floor(this.combo / 3) * 0.5; // +0.5x every 3 combo
    const el = document.getElementById('game-combo');
    if (el) {
      el.textContent = `x${this.comboMultiplier} combo:${this.combo}`;
      el.style.color = this.combo >= 6 ? 'var(--yellow)' : this.combo >= 3 ? 'var(--orange)' : 'var(--dim)';
      el.style.transform = 'scale(1.3)';
      setTimeout(() => { if (el) el.style.transform = 'scale(1)'; }, 150);
    }
  },

  resetCombo() {
    this.combo = 0;
    this.comboMultiplier = 1;
    const el = document.getElementById('game-combo');
    if (el) { el.textContent = ''; }
  },

  // Binary mode: display bytes as 00000000 instead of hex
  binaryMode: false,

  getByteDisplay(pos, val) {
    if (this.binaryMode) {
      return val.toString(2).padStart(8, '0');
    }
    return val.toString(16).toUpperCase().padStart(2, '0');
  },

  // ---- PUZZLE PLAYING ----
  startPuzzle(id) {
    this.current = id;
    const p = this.puzzles[id];
    // For restore puzzles: original = clean target, corrupted = pre-corrupted start
    if (p.cleanData) {
      this.original = [...p.cleanData];
      this.corrupted = [...p.data];
    } else {
      this.original = [...p.data];
      this.corrupted = [...p.data];
    }
    this.attemptsLeft = p.attempts;
    this.attemptsUsed = 0;
    this.selected = null;
    this.specialBytes = p.special ? [...p.special] : new Array(p.data.length).fill(0);
    this.keyUnlocked = !this.specialBytes.includes(6); // if no key byte, already unlocked
    this.starPenalty = 0;
    this.mineHit = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboMultiplier = 1;
    this.binaryMode = !!p.binary;
    this.sequenceLog = [];
    
    // Start timer
    this.puzzleTimer = 0;
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.puzzleTimer++;
      this.updateTimerDisplay();
    }, 1000);

    document.getElementById('game-title').textContent = p.title;
    document.getElementById('game-desc').textContent = p.desc;
    document.getElementById('game-binary-badge').style.display = p.binary ? '' : 'none';
    document.getElementById('game-hint').innerHTML = '';
    document.getElementById('game-hint').style.display = 'none';
    this.updateAttempts();
    this.setStatus('solve the puzzle - double-click bytes to corrupt');
    this.renderHex();
    this.showScreen('game-screen');
  },

  updateAttempts() {
    const el = document.getElementById('game-attempts');
    el.textContent = this.attemptsLeft;
    el.className = 'count' + (this.attemptsLeft <= 1 ? ' low' : '');
  },

  setStatus(msg, error = false) {
    const el = document.getElementById('game-status');
    el.textContent = msg;
    el.className = 'status' + (error ? ' error' : '');
  },

  renderHex() {
    const container = document.getElementById('hex-container');
    container.innerHTML = '';
    const p = this.puzzles[this.current];
    const isProtected = p.goal.type === 'except' ? p.goal.protected : [];
    const perRow = 16;
    
    for (let row = 0; row * perRow < this.corrupted.length; row++) {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'hex-row';
      
      const off = document.createElement('span');
      off.className = 'hex-offset';
      off.textContent = (row * perRow).toString(16).toUpperCase().padStart(8, '0');
      rowDiv.appendChild(off);
      
      let ascii = '';
      for (let col = 0; col < perRow; col++) {
        const pos = row * perRow + col;
        if (pos >= this.corrupted.length) break;
        
        const byte = document.createElement('span');
        byte.className = 'hex-byte' + (this.binaryMode ? ' binary' : '');
        const changed = this.original[pos] !== this.corrupted[pos];
        const special = this.getByteStyle(pos);
        if (changed) byte.classList.add('changed');
        if (this.selected === pos) byte.classList.add('selected');
        if (isProtected.includes(pos)) byte.classList.add('protected');
        if (special) byte.classList.add('special');
        
        // Mine proximity glow
        const minePositions = [];
        for (let m = 0; m < this.specialBytes.length; m++) {
          if (this.specialBytes[m] === 1) minePositions.push(m);
        }
        if (minePositions.length > 0 && !special) {
          const minDist = Math.min(...minePositions.map(m => Math.abs(m - pos)));
          if (minDist === 1) byte.classList.add('mine-glow-3');
          else if (minDist === 2) byte.classList.add('mine-glow-2');
          else if (minDist === 3) byte.classList.add('mine-glow-1');
        }
        
        const stype = this.specialBytes[pos] || 0;
        if (special && !changed && stype !== 1 && stype !== 7) {
          byte.textContent = special.label;
          byte.style.cssText = `background:${special.bg};font-size:11px;color:${special.color}`;
          byte.title = `special byte type ${stype}`;
        } else {
          byte.textContent = this.getByteDisplay(pos, this.corrupted[pos]);
          if (special && changed && stype !== 1 && stype !== 7) byte.style.color = special.color;
        }
        
        // Baby mode: show offset label on each byte
        if (this.babyMode) {
          const lbl = document.createElement('span');
          lbl.style.cssText = 'position:absolute;top:-10px;left:50%;transform:translateX(-50%);font-size:8px;color:var(--blue);opacity:0.7;pointer-events:none;white-space:nowrap';
          lbl.textContent = '0x' + pos.toString(16).toUpperCase();
          byte.style.position = 'relative';
          byte.appendChild(lbl);
        }
        byte.onclick = (e) => { 
          if (e.detail === 2) return; // ignore if double-click
          this.selected = pos; this.renderHex(); Sfx.click();
          // Show manual edit input
          const editEl = document.getElementById('byte-edit');
          const input = document.getElementById('byte-input');
          editEl.style.display = 'inline';
          input.value = this.binaryMode 
            ? this.corrupted[pos].toString(2).padStart(8, '0')
            : this.corrupted[pos].toString(16).toUpperCase().padStart(2, '0');
          input.focus();
          input.select();
        };
        byte.ondblclick = (e) => {
          e.preventDefault();
          // Check special byte first
          const handled = this.handleByteCorrupt(pos);
          if (!handled) { this.selected = pos; this.renderHex(); return; }
          // TAS mode
          if (this.tasMode) {
            const p = this.puzzles[this.current];
            const g = p.goal;
            let correct = false;
            if (g.type === 'offsets' && g.offsets.includes(pos)) correct = true;
            if (g.type === 'range' && pos >= g.start && pos < g.end) correct = true;
            if (g.type === 'exactly' && pos < g.n) correct = true;
            if (g.type === 'except' && !g.protected.includes(pos)) correct = true;
            if (g.type === 'magic' && pos < g.bytes.length) { this.corrupted[pos] = g.bytes[pos]; }
            else if (correct) { this.corrupted[pos] = (this.original[pos] + 1) % 256; }
            else { this.corrupted[pos] = this.original[pos]; }
          }
          this.selected = pos;
          this.renderHex();
          Sfx.corrupt();
          this.addCombo();
          this.unlockAchievement('first_corrupt', 'Point of No Return');
          if (this.getDiff().length >= 10) this.unlockAchievement('ten_corrupt', 'Corruption Spree');
          if (!this.setStatus.called) this.setStatus(`corrupted byte at offset 0x${pos.toString(16).toUpperCase()}`);
        };
        rowDiv.appendChild(byte);
        
        const b = this.corrupted[pos];
        ascii += (b >= 0x20 && b <= 0x7E) ? String.fromCharCode(b) : '.';
      }
      
      const asciiSpan = document.createElement('span');
      asciiSpan.className = 'hex-ascii';
      asciiSpan.textContent = '  ' + ascii;
      rowDiv.appendChild(asciiSpan);
      
      container.appendChild(rowDiv);
    }
  },

  getDiff() {
    const diff = [];
    for (let i = 0; i < Math.min(this.original.length, this.corrupted.length); i++) {
      if (this.original[i] !== this.corrupted[i]) diff.push(i);
    }
    return diff;
  },

  checkGoal() {
    const g = this.puzzles[this.current].goal;
    const diff = this.getDiff();
    
    switch (g.type) {
      case 'exactly':
        return diff.length === g.n;
      case 'offsets': {
        const target = new Set(g.offsets);
        if (diff.length !== g.offsets.length) return false;
        return diff.every(d => target.has(d));
      }
      case 'range': {
        const expected = [];
        for (let i = g.start; i < g.end; i++) expected.push(i);
        if (diff.length !== expected.length) return false;
        return diff.every(d => expected.includes(d));
      }
      case 'restore_all':
        return diff.length === 0;
      case 'magic':
        return g.bytes.every((b, i) => this.corrupted[i] === b);
      case 'except': {
        if (diff.length < g.min) return false;
        return diff.every(d => !g.protected.includes(d));
      }
      case 'restore_offsets':
        return g.offsets.every(i => this.original[i] === this.corrupted[i]);
      case 'mirror': {
        const diff = this.getDiff();
        const expected = [];
        for (let i = 0; i < g.n; i++) expected.push(i);
        for (let i = this.original.length - g.n; i < this.original.length; i++) expected.push(i);
        if (diff.length !== expected.length) return false;
        return diff.every(d => expected.includes(d));
      }
      case 'stride': {
        const expected = [];
        for (let i = 0; i < g.count; i++) expected.push(g.start + i * g.step);
        const diff = this.getDiff();
        if (diff.length !== expected.length) return false;
        return diff.every(d => expected.includes(d));
      }
      case 'spread': {
        const diff = this.getDiff();
        if (diff.length !== g.n) return false;
        // Check no two adjacent
        for (let i = 1; i < diff.length; i++) {
          if (diff[i] - diff[i-1] === 1) return false;
        }
        return true;
      }
      case 'except_range': {
        const diff = this.getDiff();
        if (diff.length < g.min) return false;
        return diff.every(d => d < g.protectStart || d >= g.protectEnd);
      }
      case 'exactly_range': {
        const diff = this.getDiff();
        if (diff.length !== g.n) return false;
        return diff.every(d => d >= g.min && d < g.max);
      }
      case 'echo': {
        const len = g.len;
        for (let i = 0; i < len; i++) {
          if (this.corrupted[g.start + i] !== this.corrupted[g.start + len + i]) return false;
        }
        let changed = false;
        for (let i = 0; i < len * 2; i++) {
          if (this.original[g.start + i] !== this.corrupted[g.start + i]) changed = true;
        }
        return changed;
      }
      case 'field_hospital': {
        // Count how many wounded bytes have been healed (restored to original)
        let healed = 0;
        for (const w of g.wounded) {
          if (this.original[w] === this.corrupted[w]) healed++;
        }
        // Count new corruptions (bytes that weren't originally wounded but are now changed)
        let newCorrupt = 0;
        for (let i = 0; i < this.original.length; i++) {
          if (!g.wounded.includes(i) && this.original[i] !== this.corrupted[i]) newCorrupt++;
        }
        return healed >= g.healCount && newCorrupt === g.corruptCount;
      }
      case 'ranges': {
        const diff = this.getDiff();
        const expected = [];
        for (const [s, e] of g.ranges) for (let i = s; i < e; i++) expected.push(i);
        if (diff.length !== expected.length) return false;
        return diff.every(d => expected.includes(d));
      }
      case 'spread': {
        const diff = this.getDiff();
        if (diff.length !== g.n) return false;
        const minGap = g.minGap || 1;
        for (let i = 1; i < diff.length; i++) {
          if (diff[i] - diff[i-1] < minGap) return false;
        }
        return true;
      }
      case 'sequence': {
        const diff = this.getDiff();
        const target = new Set(g.offsets);
        if (diff.length !== g.offsets.length) return false;
        if (!diff.every(d => target.has(d))) return false;
        if (g.exact && this.sequenceLog) {
          const log = this.sequenceLog.filter(o => target.has(o));
          if (log.length !== g.offsets.length) return false;
          for (let i = 0; i < g.offsets.length; i++) {
            if (log[i] !== g.offsets[i]) return false;
          }
        }
        return true;
      }
      case 'sequence_skip': {
        const actual = g.offsets.filter(o => !g.skip.includes(o));
        const diff = this.getDiff();
        const target = new Set(actual);
        if (diff.length !== actual.length) return false;
        return diff.every(d => target.has(d));
      }
      case 'sequence_mixed': {
        for (const r of g.restore) {
          if (this.original[r] !== this.corrupted[r]) return false;
        }
        const diff = this.getDiff();
        const corruptSet = new Set(g.corrupt);
        if (diff.length !== g.corrupt.length) return false;
        return diff.every(d => corruptSet.has(d));
      }
      case 'value_target': {
        for (const [offset, val] of Object.entries(g.targets)) {
          if (this.corrupted[parseInt(offset)] !== val) return false;
        }
        return true;
      }
      case 'value_target_skip': {
        for (const [offset, val] of Object.entries(g.targets)) {
          const o = parseInt(offset);
          if (g.skip && g.skip.includes(o)) continue;
          if (this.corrupted[o] !== val) return false;
        }
        return true;
      }
      case 'sequence_value': {
        for (const step of g.steps) {
          if (this.corrupted[step.offset] !== step.value) return false;
        }
        return true;
      }
      case 'sequence_echo': {
        const diff = this.getDiff();
        if (diff.length < g.offsets.length) return false;
        if (!g.offsets.every(o => this.corrupted[o] !== this.original[o])) return false;
        for (let i = 0; i < g.offsets.length; i++) {
          if (this.corrupted[g.echoStart + i] !== this.corrupted[g.offsets[i]]) return false;
        }
        return true;
      }
      case 'value_echo': {
        for (const [offset, val] of Object.entries(g.targets)) {
          if (this.corrupted[parseInt(offset)] !== val) return false;
        }
        const keys = Object.keys(g.targets);
        for (let i = 0; i < keys.length; i++) {
          if (this.corrupted[g.echoStart + i] !== this.corrupted[parseInt(keys[i])]) return false;
        }
        return true;
      }
      case 'restore_and_value': {
        for (const r of g.restore) {
          if (this.original[r] !== this.corrupted[r]) return false;
        }
        for (const [offset, val] of Object.entries(g.targets)) {
          if (this.corrupted[parseInt(offset)] !== val) return false;
        }
        return true;
      }
      case 'riddle': {
        const answer = [0x61, 0x63, 0x65, 0x62, 0xFF, 0x0C];
        for (let i = 0; i < answer.length; i++) {
          if (this.corrupted[i] !== answer[i]) return false;
        }
        return true;
      }
      case 'bit_count': {
        let found = 0;
        for (let i = 0; i < this.corrupted.length && found < goal.count; i++) {
          if (this.original[i] !== this.corrupted[i]) {
            let bits = 0;
            let v = this.corrupted[i];
            while (v) { bits += v & 1; v >>= 1; }
            if (bits === goal.bits) found++;
          }
        }
        return found >= goal.count;
      }
      case 'bit_distance': {
        for (const off of goal.offsets) {
          let diff = this.original[off] ^ this.corrupted[off];
          let bits = 0;
          while (diff) { bits += diff & 1; diff >>= 1; }
          if (bits !== goal.distance) return false;
        }
        return true;
      }
      case 'bit_invert': {
        for (const off of goal.offsets) {
          if (this.corrupted[off] !== (~this.original[off] & 0xFF)) return false;
        }
        return true;
      }
      case 'consecutive': {
        const diff = this.getDiff();
        if (diff.length !== goal.n) return false;
        for (let i = 1; i < diff.length; i++) {
          if (diff[i] - diff[i-1] !== 1) return false;
        }
        return true;
      }
    }
    return false;
  },

  submitPuzzle() {
    if (this.checkGoal()) {
      clearInterval(this.timerInterval);
      // Baby mode: no stars, no completion
      if (this.babyMode) {
        this.setStatus('solved with BABY MODE - no stars, no completion credit', true);
        Sfx.click();
        setTimeout(() => {
          this.showResult(true, 0);
          document.getElementById('result-stars').textContent = 'NO STARS (baby mode)';
          document.getElementById('result-msg').textContent = 'disable baby mode to earn stars and completion credit.';
        }, 500);
        return;
      }
      
      let stars = this.attemptsUsed === 0 ? 3 : this.attemptsUsed <= 2 ? 2 : 1;
      // Speed bonus: under par time = +1 star (max 3)
      const par = this.puzzles[this.current].diff * 15;
      if (this.puzzleTimer <= par && stars < 3) {
        stars++;
        this.setStatus('SPEED BONUS! +1 star', false);
      }
      // Combo bonus: high combo = better star chance
      if (this.maxCombo >= 6 && stars < 3) {
        stars++;
        this.setStatus('COMBO BONUS! +1 star', false);
      }
      // Apply star penalty
      if (this.starPenalty > 0) {
        stars = Math.max(1, stars - this.starPenalty);
        this.setStatus(`${this.starPenalty} star penalty applied!`, true);
      }
      // Gold bonus
      const goldCount = this.specialBytes.filter(t => t === 4).length;
      const goldCorrupted = this.getDiff().filter(d => this.specialBytes[d] === 4).length;
      if (goldCorrupted > 0) {
        stars = Math.min(3, stars + 1);
        this.setStatus(`GOLD BONUS! +1 star`, false);
      }
      
      this.completed[this.current] = true;
      this.stars[this.current] = Math.max(this.stars[this.current], stars);
      this.saveProgress();
      
      // Show time + combo + coins in result
      const timeStr = `${Math.floor(this.puzzleTimer/60)}:${(this.puzzleTimer%60).toString().padStart(2,'0')}`;
      const resultInfo = document.getElementById('result-info');
      if (resultInfo) resultInfo.textContent = `time: ${timeStr} | combo: ${this.maxCombo} | +${coinsEarned} coins | +${stars * 10 + this.puzzles[this.current].diff * 5} XP`;
      
      Sfx.success();
      this.showResult(true, stars);
      
      if (this.completed.every(Boolean)) {
        this.unlockAchievement('all_solved', 'CHAOS MASTER');
        if (this.stars.every(s => s >= 3)) this.unlockAchievement('all_perfect', 'PERFECT RUN');
      }
      if (stars === 3) {
        this.unlockAchievement('perfect_' + this.current, 'PERFECT: ' + this.puzzles[this.current].title);
      }
    } else {
      this.attemptsLeft--;
      this.attemptsUsed++;
      this.updateAttempts();
      
      if (this.attemptsLeft <= 0) {
        clearInterval(this.timerInterval);
        Sfx.fail();
        this.showResult(false, 0);
      } else {
        Sfx.fail();
        this.resetCombo();
        const diff = this.getDiff();
        this.setStatus(`wrong - ${diff.length} bytes changed, ${this.attemptsLeft} attempts left`, true);
        // Show hint after 2 failed attempts
        if (this.attemptsUsed >= 2) {
          const hintEl = document.getElementById('game-hint');
          hintEl.innerHTML = 'hint: ' + this.puzzles[this.current].hint;
          hintEl.style.display = 'block';
        }
        // Screen shake on wrong
        const gs = document.getElementById('game-screen');
        gs.style.animation = 'none'; gs.offsetHeight;
        gs.style.animation = 'shake 0.3s ease-in-out';
      }
    }
  },

  showResult(win, stars) {
    const overlay = document.getElementById('result-overlay');
    const title = document.getElementById('result-title');
    const starsEl = document.getElementById('result-stars');
    const info = document.getElementById('result-info');
    const msg = document.getElementById('result-msg');
    const retry = document.getElementById('result-retry');
    const next = document.getElementById('result-next');
    
    if (win) {
      title.textContent = 'SOLVED';
      title.className = 'result-title win';
      starsEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      info.textContent = `attempts used: ${this.attemptsUsed}`;
      retry.style.display = 'none';
      next.style.display = '';
      
      const allDone = this.completed.every(Boolean);
      if (allDone) {
        msg.textContent = 'ALL PUZZLES COMPLETE! Free roam is now unlocked.';
        next.textContent = '[ FREE ROAM ]';
        next.onclick = () => { overlay.classList.remove('active'); this.startFreeRoam(); };
      } else {
        msg.textContent = '';
        next.textContent = '[ NEXT PUZZLE ]';
        next.onclick = () => { overlay.classList.remove('active'); this.nextPuzzle(); };
      }
    } else {
      title.textContent = 'OUT OF ATTEMPTS';
      title.className = 'result-title lose';
      starsEl.textContent = '';
      info.textContent = '';
      msg.textContent = 'the chaos consumed your attempts. try again, agent.';
      retry.style.display = '';
      next.style.display = 'none';
    }
    
    overlay.classList.add('active');
  },

  retryPuzzle() {
    document.getElementById('result-overlay').classList.remove('active');
    this.startPuzzle(this.current);
  },

  nextPuzzle() {
    document.getElementById('result-overlay').classList.remove('active');
    for (let i = 1; i <= this.puzzles.length; i++) {
      const idx = (this.current + i) % this.puzzles.length;
      if (!this.completed[idx]) { this.startPuzzle(idx); return; }
    }
    this.showPuzzles();
  },

  quitPuzzle() {
    clearInterval(this.timerInterval);
    this.showPuzzles();
  },

  resetPuzzle() {
    clearInterval(this.timerInterval);
    this.corrupted = [...this.original];
    this.selected = null;
    document.getElementById('byte-edit').style.display = 'none';
    this.renderHex();
    this.setStatus('reset to original');
    Sfx.navigate();
  },

  applyByteEdit() {
    if (this.selected === null) return;
    const input = document.getElementById('byte-input');
    let val;
    if (this.binaryMode) {
      val = parseInt(input.value, 2);
    } else {
      val = parseInt(input.value, 16);
    }
    if (isNaN(val) || val < 0 || val > 255) {
      this.setStatus(this.binaryMode ? 'invalid binary (00000000-11111111)' : 'invalid hex value (00-FF)', true);
      return;
    }
    this.corrupted[this.selected] = val;
    this.renderHex();
    Sfx.corrupt();
    this.unlockAchievement('byte_editor', 'Hands On');
    this.setStatus(`set byte at 0x${this.selected.toString(16).toUpperCase()} to 0x${val.toString(16).toUpperCase().padStart(2, '0')}`);
  },

  // ---- FREE ROAM ----
  startFreeRoam() {
    if (!this.completed.every(Boolean)) {
      this.unlockAchievement('cheater', 'NICE TRY');
      return;
    }
    document.getElementById('fr-filename').textContent = '';
    document.getElementById('fr-controls').style.display = 'none';
    document.getElementById('fr-hex').innerHTML = '';
    document.getElementById('fr-output').classList.remove('active');
    this.frOriginal = [];
    this.frCorrupted = [];
    this.unlockAchievement('freeroam_entered', 'Unleashed');
    this.showScreen('freeroam-screen');
  },

  frOpen() {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.frPath = file.name;
        this.frName = file.name;
        this.frOriginal = [...new Uint8Array(reader.result)];
        this.frCorrupted = [...this.frOriginal];
        this.frSelected = null;
        document.getElementById('fr-filename').textContent = file.name;
        document.getElementById('fr-controls').style.display = 'flex';
        this.renderFrHex();
        Sfx.click();
      };
      reader.readAsArrayBuffer(file);
    };
    input.click();
  },

  renderFrHex() {
    const container = document.getElementById('fr-hex');
    container.innerHTML = '';
    const perRow = 16;
    
    for (let row = 0; row * perRow < this.frCorrupted.length; row++) {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'hex-row';
      
      const off = document.createElement('span');
      off.className = 'hex-offset';
      off.textContent = (row * perRow).toString(16).toUpperCase().padStart(8, '0');
      rowDiv.appendChild(off);
      
      let ascii = '';
      for (let col = 0; col < perRow; col++) {
        const pos = row * perRow + col;
        if (pos >= this.frCorrupted.length) break;
        
        const byte = document.createElement('span');
        byte.className = 'hex-byte';
        if (this.frOriginal[pos] !== this.frCorrupted[pos]) byte.classList.add('changed');
        if (this.frSelected === pos) byte.classList.add('selected');
        byte.textContent = this.frCorrupted[pos].toString(16).toUpperCase().padStart(2, '0');
        byte.onclick = (e) => { 
          if (e.detail === 2) return;
          this.frSelected = pos; this.renderFrHex(); Sfx.click(); 
        };
        byte.ondblclick = (e) => {
          e.preventDefault();
          this.frCorrupted[pos] = Math.floor(Math.random() * 256);
          this.frSelected = pos;
          this.renderFrHex();
          Sfx.corrupt();
        };
        rowDiv.appendChild(byte);
        
        const b = this.frCorrupted[pos];
        ascii += (b >= 0x20 && b <= 0x7E) ? String.fromCharCode(b) : '.';
      }
      
      const asciiSpan = document.createElement('span');
      asciiSpan.className = 'hex-ascii';
      asciiSpan.textContent = '  ' + ascii;
      rowDiv.appendChild(asciiSpan);
      
      container.appendChild(rowDiv);
    }
  },

  frRandom() {
    const count = parseInt(document.getElementById('fr-count').value);
    this.frCorrupted = [...this.frOriginal];
    for (let i = 0; i < count; i++) {
      const pos = Math.floor(Math.random() * this.frCorrupted.length);
      this.frCorrupted[pos] = Math.floor(Math.random() * 256);
    }
    this.renderFrHex();
    Sfx.corrupt();
    const frDiff = this.frOriginal.filter((v, i) => v !== this.frCorrupted[i]).length;
    if (frDiff >= 50) this.unlockAchievement('freeroam_corrupt', 'Agent of Chaos');
  },

  frRestore() {
    this.frCorrupted = [...this.frOriginal];
    this.renderFrHex();
    Sfx.navigate();
  },

  frSave() {
    const blob = new Blob([new Uint8Array(this.frCorrupted)], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const ext = this.frName.includes('.') ? this.frName.split('.').pop() : 'bin';
    const stem = this.frName.includes('.') ? this.frName.split('.').slice(0, -1).join('.') : this.frName;
    a.download = `${stem}_corrupted.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
    Sfx.success();
  },

  frLaunch() {
    // Browser can't launch files - show message
    const out = document.getElementById('fr-output');
    out.classList.add('active');
    out.textContent = 'browser sandbox: cannot execute files directly\nsave the corrupted file and run it manually to see the chaos';
    Sfx.fail();
  },

  // ---- SETTINGS ----
  showSettings() {
    this.updateSettingsUI();
    this.showScreen('settings-screen');
  },

  updateSettingsUI() {
    const theme = localStorage.getItem('hexchaos_theme') || 'dark';
    document.getElementById('theme-dark').style.borderColor = theme === 'dark' ? 'var(--red)' : 'var(--dim)';
    document.getElementById('theme-light').style.borderColor = theme === 'light' ? 'var(--red)' : 'var(--dim)';
    
    const musicOn = localStorage.getItem('hexchaos_music') === 'on';
    document.getElementById('music-toggle').textContent = musicOn ? '[ MUSIC: ON ]' : '[ MUSIC: OFF ]';
    
    const sfxOn = localStorage.getItem('hexchaos_sfx') !== 'off';
    document.getElementById('sfx-toggle').textContent = sfxOn ? '[ SFX: ON ]' : '[ SFX: OFF ]';
    
    const babyOn = localStorage.getItem('hexchaos_baby') === 'on';
    document.getElementById('baby-toggle').textContent = `[ BABY MODE: ${babyOn ? 'ON' : 'OFF'} ]`;
    
    const vol = localStorage.getItem('hexchaos_vol') || '30';
    document.getElementById('music-vol').value = vol;
    document.getElementById('music-vol-val').textContent = vol + '%';
  },

  setTheme(theme) {
    localStorage.setItem('hexchaos_theme', theme);
    this.applyTheme();
    this.updateSettingsUI();
    if (theme === 'light') this.unlockAchievement('light_mode', 'Enlightened');
    Sfx.click();
  },

  applyTheme() {
    const theme = localStorage.getItem('hexchaos_theme') || 'dark';
    const root = document.documentElement;
    if (theme === 'light') {
      root.style.setProperty('--bg', '#f0f0f5');
      root.style.setProperty('--bg2', '#e0e0e8');
      root.style.setProperty('--bg3', '#d0d0d8');
      root.style.setProperty('--text', '#2a2a3a');
      root.style.setProperty('--dim', '#888899');
      root.style.setProperty('--hex', '#555566');
      root.style.setProperty('--changed', '#cc4422');
      root.style.setProperty('--selected', '#2266cc');
      document.body.style.background = '#f0f0f5';
    } else {
      root.style.setProperty('--bg', '#0a0a0f');
      root.style.setProperty('--bg2', '#12121a');
      root.style.setProperty('--bg3', '#1a1a25');
      root.style.setProperty('--text', '#c0c0d0');
      root.style.setProperty('--dim', '#555566');
      root.style.setProperty('--hex', '#8888aa');
      root.style.setProperty('--changed', '#ff6644');
      root.style.setProperty('--selected', '#44aaff');
      document.body.style.background = '#0a0a0f';
    }
  },

  music: null,
  musicPlaying: false,

  toggleMusic() {
    const on = localStorage.getItem('hexchaos_music') === 'on';
    if (on) {
      localStorage.setItem('hexchaos_music', 'off');
      if (this.music) { this.music.pause(); this.musicPlaying = false; }
    } else {
      localStorage.setItem('hexchaos_music', 'on');
      this.startMusic();
    }
    this.updateSettingsUI();
    Sfx.click();
  },

  startMusic() {
    if (!this.music) {
      this.music = new Audio('coffee.mp3');
      this.music.loop = true;
      const vol = (localStorage.getItem('hexchaos_vol') || '30') / 100;
      this.music.volume = vol;
    }
    this.music.play().then(() => { this.musicPlaying = true; }).catch(() => {});
  },

  setMusicVol(val) {
    localStorage.setItem('hexchaos_vol', val);
    document.getElementById('music-vol-val').textContent = val + '%';
    if (this.music) this.music.volume = val / 100;
  },

  toggleSfx() {
    const on = localStorage.getItem('hexchaos_sfx') !== 'off';
    localStorage.setItem('hexchaos_sfx', on ? 'off' : 'on');
    this.updateSettingsUI();
    if (!on) Sfx.click();
  },

  titleClicks: 0,
  secretDots: [],
  footerSecret: 0,
  secretsFound: new Set(),

  titleClick() {
    this.titleClicks++;
    const logo = document.getElementById('title-logo');
    Sfx.click();
    
    if (this.titleClicks === 3) {
      logo.classList.add('clicks-3');
      this.setStatus('the logo glitches...');
      Sfx.corrupt();
      setTimeout(() => logo.classList.remove('clicks-3'), 2000);
    }
    
    if (this.titleClicks === 5) {
      logo.classList.add('clicks-5');
      this.unlockAchievement('title_5', 'Persistent Clicker');
      Sfx.achievement();
      // Reveal first secret dot hint
      this.revealSecretHint('the corners have eyes...');
    }
    
    if (this.titleClicks === 10) {
      this.unlockAchievement('title_10', 'Logo Destroyer');
      Sfx.achievement();
      this.revealSecretHint('you really want these secrets, huh');
    }
    
    if (this.titleClicks === 20) {
      this.unlockAchievement('title_20', 'INSANE');
      Sfx.achievement();
      logo.style.color = 'var(--purple)';
      logo.textContent = 'HEXCHAOS?';
    }
  },

  revealSecretHint(msg) {
    const el = document.getElementById('menu-secret');
    el.innerHTML = `<span style="color:var(--purple);font-size:11px;letter-spacing:2px;opacity:0.7">${msg}</span>`;
    setTimeout(() => { el.innerHTML = ''; }, 4000);
  },

  initSecrets() {
    // Create hidden dots in corners
    const positions = [
      { top: '15px', left: '15px' },      // top-left
      { top: '15px', right: '15px' },      // top-right
      { bottom: '40px', left: '15px' },    // bottom-left
      { bottom: '40px', right: '15px' },   // bottom-right
      { top: '50%', left: '50%' },         // center (hidden)
    ];
    
    positions.forEach((pos, i) => {
      const dot = document.createElement('div');
      dot.className = 'secret-dot';
      Object.assign(dot.style, pos);
      if (pos.top === '50%') { dot.style.transform = 'translate(-50%,-50%)'; dot.style.opacity = '0'; }
      dot.dataset.secret = i;
      dot.onclick = () => this.clickSecretDot(i, dot);
      document.body.appendChild(dot);
      this.secretDots.push(dot);
    });
    
    // Footer hex string
    const footer = document.getElementById('footer-hex');
    if (footer) {
      const hex = '4865786368616f7320697320657465726e616c'; // "hexchaos is eternal"
      footer.innerHTML = hex.split('').map((c, i) => 
        `<span data-i="${i}" onclick="Game.clickFooter(${i})">${c}</span>`
      ).join('');
    }
  },

  clickSecretDot(i, el) {
    if (this.secretsFound.has('dot_' + i)) return;
    this.secretsFound.add('dot_' + i);
    el.classList.add('found');
    Sfx.achievement();
    
    const found = this.secretsFound.size;
    this.setStatus(`secret ${found}/6 found`);
    
    if (found === 1) this.unlockAchievement('secret_1', 'Dot Hunter');
    if (found === 3) this.unlockAchievement('secret_3', 'Dot Collector');
    if (found === 5) {
      this.unlockAchievement('secret_5', 'ALL DOTS');
      this.revealSecretHint('you found them all. the gooby is pleased.');
    }
    
    // 5th dot reveals admin link
    if (i === 4) {
      const el2 = document.getElementById('menu-secret');
      el2.innerHTML = '<span style="color:var(--yellow);font-size:13px;letter-spacing:2px;cursor:pointer" onclick="Game.showAdmin()">the void opens. click to enter.</span>';
    }
  },

  clickFooter(i) {
    // Clicking hex chars in order: type "gooby" (67 6f6f 62 79)
    // g=67, o=6f, o=6f, b=62, y=79
    const target = '676f6f6279'; // "gooby" in hex
    const clicked = (this.footerSecret || '').toString();
    
    // Get the char at position i
    const hex = '4865786368616f7320697320657465726e616c';
    const ch = hex[i];
    
    this.footerSecret = (this.footerSecret || '') + ch;
    
    // Check if last 10 chars match "gooby" hex
    if (this.footerSecret.length > 10) {
      this.footerSecret = this.footerSecret.slice(-10);
    }
    
    if (this.footerSecret === target) {
      this.unlockAchievement('gooby_footer', 'THE GOOBY IS ETERNAL');
      Sfx.achievement();
      const el = document.getElementById('menu-secret');
      el.innerHTML = '<span style="color:var(--yellow);font-size:16px;letter-spacing:4px">GOOBY IS ETERNAL</span>';
      setTimeout(() => { el.innerHTML = ''; }, 5000);
      this.footerSecret = '';
      
      // Highlight all footer chars
      document.querySelectorAll('#footer-hex span').forEach(s => s.classList.add('found'));
    }
  },

  // ═══════════════ GRAPH PUZZLE ENGINE ═══════════════
  graphNodes: [],
  graphLinks: [],
  graphTarget: [],
  graphUndoStack: [],
  graphDragFrom: null, // {node, port}

  // Node type definitions (from Haydee director graph)
  nodeTypes: {
    Button:   { color: '#4488ff', inputs: [], outputs: ['OnInteract', 'OnManual', 'OnRemote'] },
    Once:     { color: '#44ff88', inputs: [], outputs: ['Repeat'] },
    Startup:  { color: '#ffcc44', inputs: [], outputs: ['Repeat'] },
    ReadBool: { color: '#aa44ff', inputs: ['Input'], outputs: ['True', 'False'] },
    WriteBool:{ color: '#aa44ff', inputs: ['Input'], outputs: [] },
    Enable:   { color: '#ff4444', inputs: ['Toggle', 'Enable', 'Disable'], outputs: [] },
    Disable:  { color: '#ff4444', inputs: ['Toggle', 'Enable', 'Disable'], outputs: [] },
    Play:     { color: '#ff8844', inputs: ['Input'], outputs: [] },
    Target:   { color: '#44ffff', inputs: ['Input'], outputs: [] },
  },

  startGraphPuzzle(id) {
    this.current = id;
    const p = this.puzzles[id];
    this.graphTarget = p.graph || [];
    this.graphNodes = p.nodes || [];
    this.graphLinks = [];
    this.graphUndoStack = [];
    this.graphDragFrom = null;
    this.attemptsLeft = p.attempts;
    this.attemptsUsed = 0;

    document.getElementById('graph-title').textContent = p.title;
    document.getElementById('graph-desc').textContent = p.desc;
    document.getElementById('graph-hint').innerHTML = 'hint: ' + p.hint;
    document.getElementById('graph-status').textContent = '';
    this.updateGraphAttempts();

    this.renderGraphTarget();
    this.renderGraphEditor();
    this.showScreen('graph-screen');
  },

  updateGraphAttempts() {
    const el = document.getElementById('graph-attempts');
    el.textContent = this.attemptsLeft;
    el.className = 'count' + (this.attemptsLeft <= 1 ? ' low' : '');
  },

  renderGraphTarget() {
    const canvas = document.getElementById('graph-target');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Layout nodes in a row
    const nodes = this.graphTarget.nodes || [];
    const links = this.graphTarget.links || [];
    const positions = {};

    nodes.forEach((n, i) => {
      const x = 60 + (i % 4) * 100;
      const y = 60 + Math.floor(i / 4) * 120;
      positions[n.id] = { x, y, type: n.type };
    });

    // Draw links
    ctx.strokeStyle = '#44ff88';
    ctx.lineWidth = 2;
    links.forEach(l => {
      const from = positions[l.from];
      const to = positions[l.to];
      if (from && to) {
        ctx.beginPath();
        ctx.moveTo(from.x + 40, from.y + 20);
        ctx.lineTo(to.x + 40, to.y);
        ctx.stroke();
        // Arrow
        ctx.fillStyle = '#44ff88';
        ctx.beginPath();
        ctx.moveTo(to.x + 40, to.y);
        ctx.lineTo(to.x + 35, to.y - 8);
        ctx.lineTo(to.x + 45, to.y - 8);
        ctx.fill();
      }
    });

    // Draw nodes
    nodes.forEach(n => {
      const pos = positions[n.id];
      if (!pos) return;
      const type = this.nodeTypes[n.type] || { color: '#888' };
      
      // Node box
      ctx.fillStyle = '#1a1a25';
      ctx.strokeStyle = type.color;
      ctx.lineWidth = 2;
      ctx.fillRect(pos.x, pos.y, 80, 40);
      ctx.strokeRect(pos.x, pos.y, 80, 40);
      
      // Label
      ctx.fillStyle = type.color;
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(n.type, pos.x + 40, pos.y + 24);
      
      // Output ports (right side)
      const outs = (this.nodeTypes[n.type] || {}).outputs || [];
      outs.forEach((o, i) => {
        const py = pos.y + 10 + i * 10;
        ctx.fillStyle = type.color;
        ctx.beginPath();
        ctx.arc(pos.x + 80, py, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      
      // Input ports (left side)
      const ins = (this.nodeTypes[n.type] || {}).inputs || [];
      ins.forEach((inp, i) => {
        const py = pos.y + 10 + i * 10;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pos.x, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = type.color;
        ctx.stroke();
      });
    });
  },

  renderGraphEditor() {
    const canvas = document.getElementById('graph-editor');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const nodes = this.graphTarget.nodes || [];
    const positions = {};

    nodes.forEach((n, i) => {
      const x = 60 + (i % 4) * 100;
      const y = 60 + Math.floor(i / 4) * 120;
      positions[n.id] = { x, y, type: n.type };
    });

    // Draw player's links
    ctx.strokeStyle = '#ff8844';
    ctx.lineWidth = 2;
    this.graphLinks.forEach(l => {
      const from = positions[l.from];
      const to = positions[l.to];
      if (from && to) {
        ctx.beginPath();
        ctx.moveTo(from.x + 40, from.y + 20);
        ctx.lineTo(to.x + 40, to.y);
        ctx.stroke();
      }
    });

    // Draw drag preview
    if (this.graphDragFrom) {
      const from = positions[this.graphDragFrom.node];
      if (from) {
        ctx.strokeStyle = '#ffff44';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(from.x + 40, from.y + 20);
        ctx.lineTo(this._mouseX || 0, this._mouseY || 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Draw nodes
    nodes.forEach(n => {
      const pos = positions[n.id];
      if (!pos) return;
      const type = this.nodeTypes[n.type] || { color: '#888' };
      
      ctx.fillStyle = '#1a1a25';
      ctx.strokeStyle = type.color;
      ctx.lineWidth = 2;
      ctx.fillRect(pos.x, pos.y, 80, 40);
      ctx.strokeRect(pos.x, pos.y, 80, 40);
      
      ctx.fillStyle = type.color;
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(n.type, pos.x + 40, pos.y + 24);
      
      // Output ports
      const outs = (this.nodeTypes[n.type] || {}).outputs || [];
      outs.forEach((o, i) => {
        const py = pos.y + 10 + i * 10;
        ctx.fillStyle = type.color;
        ctx.beginPath();
        ctx.arc(pos.x + 80, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      
      // Input ports
      const ins = (this.nodeTypes[n.type] || {}).inputs || [];
      ins.forEach((inp, i) => {
        const py = pos.y + 10 + i * 10;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pos.x, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = type.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    });

    // Node IDs
    ctx.fillStyle = '#666';
    ctx.font = '9px monospace';
    ctx.textAlign = 'left';
    nodes.forEach(n => {
      const pos = positions[n.id];
      if (pos) ctx.fillText(n.id, pos.x, pos.y - 4);
    });
  },

  onGraphClick(e) {
    const canvas = document.getElementById('graph-editor');
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    this._mouseX = mx;
    this._mouseY = my;

    const nodes = this.graphTarget.nodes || [];
    const positions = {};
    nodes.forEach((n, i) => {
      const x = 60 + (i % 4) * 100;
      const y = 60 + Math.floor(i / 4) * 120;
      positions[n.id] = { x, y, type: n.type };
    });

    // Check if clicking an output port
    for (const n of nodes) {
      const pos = positions[n.id];
      if (!pos) continue;
      const outs = (this.nodeTypes[n.type] || {}).outputs || [];
      for (let i = 0; i < outs.length; i++) {
        const px = pos.x + 80;
        const py = pos.y + 10 + i * 10;
        if (Math.hypot(mx - px, my - py) < 8) {
          this.graphDragFrom = { node: n.id, port: outs[i] };
          this.renderGraphEditor();
          return;
        }
      }
    }

    // Check if clicking an input port (and we have a drag source)
    if (this.graphDragFrom) {
      for (const n of nodes) {
        const pos = positions[n.id];
        if (!pos || n.id === this.graphDragFrom.node) continue;
        const ins = (this.nodeTypes[n.type] || {}).inputs || [];
        for (let i = 0; i < ins.length; i++) {
          const px = pos.x;
          const py = pos.y + 10 + i * 10;
          if (Math.hypot(mx - px, my - py) < 8) {
            // Create link
            const link = { from: this.graphDragFrom.node, to: n.id, fromPort: this.graphDragFrom.port, toPort: ins[i] };
            // Check if already exists
            const exists = this.graphLinks.some(l => l.from === link.from && l.to === link.to && l.fromPort === link.fromPort && l.toPort === link.toPort);
            if (!exists) {
              this.graphUndoStack.push([...this.graphLinks]);
              this.graphLinks.push(link);
              Sfx.click();
            }
            this.graphDragFrom = null;
            this.renderGraphEditor();
            return;
          }
        }
      }
      this.graphDragFrom = null;
      this.renderGraphEditor();
    }
  },

  onGraphMove(e) {
    if (!this.graphDragFrom) return;
    const canvas = document.getElementById('graph-editor');
    const rect = canvas.getBoundingClientRect();
    this._mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    this._mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    this.renderGraphEditor();
  },

  graphClear() {
    this.graphLinks = [];
    this.graphUndoStack = [];
    this.renderGraphEditor();
    Sfx.navigate();
  },

  graphUndo() {
    if (this.graphUndoStack.length > 0) {
      this.graphLinks = this.graphUndoStack.pop();
      this.renderGraphEditor();
      Sfx.navigate();
    }
  },

  graphSubmit() {
    const target = this.graphTarget.links || [];
    const player = this.graphLinks;

    if (player.length !== target.length) {
      document.getElementById('graph-status').textContent = `wrong — ${player.length} links, need ${target.length}`;
      document.getElementById('graph-status').style.color = 'var(--red)';
      this.attemptsLeft--;
      this.updateGraphAttempts();
      Sfx.fail();
      if (this.attemptsLeft <= 0) this.showResult(false, 0);
      return;
    }

    // Check each target link exists in player's links
    const playerSet = new Set(player.map(l => `${l.from}->${l.to}:${l.fromPort}->${l.toPort}`));
    const targetSet = new Set(target.map(l => `${l.from}->${l.to}:${l.fromPort}->${l.toPort}`));

    let allMatch = true;
    for (const t of targetSet) {
      if (!playerSet.has(t)) { allMatch = false; break; }
    }

    if (allMatch) {
      const stars = this.attemptsUsed === 0 ? 3 : this.attemptsUsed <= 2 ? 2 : 1;
      this.completed[this.current] = true;
      this.stars[this.current] = Math.max(this.stars[this.current], stars);
      this.saveProgress();
      Sfx.success();
      document.getElementById('graph-status').textContent = 'GRAPH MATCHED!';
      document.getElementById('graph-status').style.color = 'var(--green)';
      setTimeout(() => this.showResult(true, stars), 800);
    } else {
      this.attemptsLeft--;
      this.attemptsUsed++;
      this.updateGraphAttempts();
      Sfx.fail();
      document.getElementById('graph-status').textContent = `wrong — links don't match the target (${this.attemptsLeft} left)`;
      document.getElementById('graph-status').style.color = 'var(--red)';
      if (this.attemptsLeft <= 0) this.showResult(false, 0);
    }
  },

  // ═══════════════ REWARD SYSTEM ═══════════════
  coins: 0,
  totalCoinsEarned: 0,
  level: 1,
  xp: 0,
  streak: 0,
  lastPlayDate: null,
  ownedItems: new Set(),
  equippedItems: {},
  powerups: { extraAttempt: 0, hintReveal: 0, timeFreeze: 0 },

  xpForLevel(l) { return l * 100; },

  addXP(amount) {
    this.xp += amount;
    this.totalCoinsEarned += 0; // placeholder
    while (this.xp >= this.xpForLevel(this.level)) {
      this.xp -= this.xpForLevel(this.level);
      this.level++;
      this.unlockAchievement('level_' + this.level, 'Level ' + this.level + ' Reached');
      // Level up reward: coins
      const bonus = this.level * 10;
      this.coins += bonus;
      this.showToast('LEVEL UP!', `Level ${this.level}! +${bonus} chaos coins`);
    }
    this.saveProgress();
  },

  addCoins(amount) {
    this.coins += amount;
    this.totalCoinsEarned += amount;
    this.saveProgress();
  },

  spendCoins(amount) {
    if (this.coins < amount) return false;
    this.coins -= amount;
    this.saveProgress();
    return true;
  },

  showToast(title, msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-title').textContent = title;
    document.getElementById('toast-msg').textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  },

  // Calculate coins earned from a puzzle solution
  calculateReward(stars, attemptsUsed, puzzleDiff, maxCombo, timeTaken, parTime) {
    let coins = 0;
    coins += stars * 10;                          // 10-30 from stars
    coins += puzzleDiff * 5;                       // 5-25 from difficulty
    if (attemptsUsed === 0) coins += 20;           // perfect bonus
    if (timeTaken <= parTime) coins += 15;         // speed bonus
    coins += Math.floor(maxCombo * 2);             // combo bonus
    return coins;
  },

  // ═══════════════ SHOP ITEMS ═══════════════
  shopItems: [
    // COSMETICS - THEMES
    { id: 'theme_neon', name: 'Neon Glow', category: 'theme', price: 50, desc: 'cyan/magenta neon theme', type: 'theme', data: { bg: '#0a0014', bg2: '#12001f', bg3: '#1a002a', accent: '#00ffff', text: '#e0e0ff' } },
    { id: 'theme_forest', name: 'Forest', category: 'theme', price: 50, desc: 'deep green woodland theme', type: 'theme', data: { bg: '#0a120a', bg2: '#121a12', bg3: '#1a2a1a', accent: '#44ff88', text: '#c0e0c0' } },
    { id: 'theme_sunset', name: 'Sunset', category: 'theme', price: 50, desc: 'warm orange/pink theme', type: 'theme', data: { bg: '#1a0a0a', bg2: '#2a1212', bg3: '#3a1a1a', accent: '#ff8844', text: '#e0c0c0' } },
    { id: 'theme_ocean', name: 'Deep Ocean', category: 'theme', price: 75, desc: 'deep blue abyss theme', type: 'theme', data: { bg: '#0a0a1a', bg2: '#12122a', bg3: '#1a1a3a', accent: '#4488ff', text: '#c0d0ff' } },
    { id: 'theme_void', name: 'Void', category: 'theme', price: 100, desc: 'pure black and white', type: 'theme', data: { bg: '#000000', bg2: '#0a0a0a', bg3: '#141414', accent: '#ffffff', text: '#cccccc' } },

    // COSMETICS - BYTE COLORS
    { id: 'color_gold', name: 'Gold Bytes', category: 'bytes', price: 40, desc: 'golden hex values', type: 'byteColor', data: { normal: '#ffd700', changed: '#ff6600' } },
    { id: 'color_cyan', name: 'Cyan Bytes', category: 'bytes', price: 40, desc: 'cyan hex values', type: 'byteColor', data: { normal: '#00ffff', changed: '#ff00ff' } },
    { id: 'color_matrix', name: 'Matrix', category: 'bytes', price: 75, desc: 'green rain effect', type: 'byteColor', data: { normal: '#00ff41', changed: '#ff0041' } },

    // COSMETICS - EFFECTS
    { id: 'fx_sparkle', name: 'Sparkle Trail', category: 'effects', price: 60, desc: 'particles follow cursor', type: 'effect', data: 'sparkle' },
    { id: 'fx_rainbow', name: 'Rainbow Combo', category: 'effects', price: 80, desc: 'combo text cycles colors', type: 'effect', data: 'rainbow' },
    { id: 'fx_shake_more', name: 'Extra Shake', category: 'effects', price: 30, desc: 'screen shakes harder on wrong', type: 'effect', data: 'hardshake' },

    // GAMEPLAY UNLOCKS
    { id: 'mode_speedrun', name: 'Speedrun Mode', category: 'gameplay', price: 150, desc: 'global timer across all puzzles', type: 'mode', data: 'speedrun' },
    { id: 'mode_nohint', name: 'No Hint Mode', category: 'gameplay', price: 100, desc: 'hints never appear,2x coins', type: 'mode', data: 'nohint' },
    { id: 'mode_hardcore', name: 'Hardcore', category: 'gameplay', price: 200, desc: '1 attempt per puzzle, 3x coins', type: 'mode', data: 'hardcore' },

    // POWER-UPS (consumable)
    { id: 'pu_extra_attempt', name: '+1 Attempt', category: 'powerup', price: 15, desc: 'buy extra attempt in current puzzle', type: 'powerup', data: 'extraAttempt', consumable: true },
    { id: 'pu_hint_reveal', name: 'Hint Reveal', category: 'powerup', price: 20, desc: 'instantly show the hint', type: 'powerup', data: 'hintReveal', consumable: true },
    { id: 'pu_time_freeze', name: 'Time Freeze', category: 'powerup', price: 25, desc: 'pause the timer for 30 seconds', type: 'powerup', data: 'timeFreeze', consumable: true },
    { id: 'pu_double_coins', name: '2x Coins', category: 'powerup', price: 30, desc: 'double coin reward on next solve', type: 'powerup', data: 'doubleCoins', consumable: true },
  ],

  buyItem(id) {
    const item = this.shopItems.find(i => i.id === id);
    if (!item) return false;
    if (this.ownedItems.has(id) && !item.consumable) return false;
    if (!this.spendCoins(item.price)) {
      this.showToast('NOT ENOUGH', `need ${item.price} chaos coins`);
      return false;
    }
    if (item.consumable) {
      this.powerups[item.data] = (this.powerups[item.data] || 0) + 1;
    } else {
      this.ownedItems.add(id);
    }
    this.showToast('PURCHASED', item.name);
    Sfx.success();
    this.saveProgress();
    return true;
  },

  usePowerup(type) {
    if ((this.powerups[type] || 0) <= 0) return false;
    this.powerups[type]--;
    this.saveProgress();
    return true;
  },

  // ═══════════════ SHOP UI ═══════════════
  showShop() {
    const el = document.getElementById('shop-content');
    if (!el) return;
    el.innerHTML = '';
    
    // Header
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:16px';
    header.innerHTML = `
      <span style="color:var(--yellow);font-size:18px;letter-spacing:2px">CHAOS SHOP</span>
      <span style="color:var(--yellow);font-size:16px">🪙 ${this.coins}</span>
    `;
    el.appendChild(header);

    // Categories
    const categories = ['theme', 'bytes', 'effects', 'gameplay', 'powerup'];
    const catNames = { theme: 'THEMES', bytes: 'BYTE COLORS', effects: 'EFFECTS', gameplay: 'GAMEPLAY', powerup: 'POWER-UPS' };

    for (const cat of categories) {
      const items = this.shopItems.filter(i => i.category === cat);
      if (items.length === 0) continue;

      const section = document.createElement('div');
      section.style.cssText = 'margin-bottom:16px';
      section.innerHTML = `<div style="color:var(--dim);font-size:11px;letter-spacing:3px;margin-bottom:8px">${catNames[cat]}</div>`;
      
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px';

      for (const item of items) {
        const owned = this.ownedItems.has(item.id);
        const canAfford = this.coins >= item.price;
        const card = document.createElement('div');
        card.style.cssText = `background:var(--bg2);border:1px solid ${owned ? 'var(--green)' : canAfford ? 'var(--dim)' : '#222'};padding:10px;cursor:${canAfford || owned ? 'pointer' : 'not-allowed'};opacity:${owned || canAfford ? '1' : '0.4'}`;
        
        if (owned && !item.consumable) {
          card.innerHTML = `<div style="color:var(--green);font-size:13px">✓ ${item.name}</div><div style="color:var(--dim);font-size:11px">${item.desc}</div>`;
        } else {
          const count = item.consumable ? (this.powerups[item.data] || 0) : 0;
          card.innerHTML = `
            <div style="color:var(--text);font-size:13px">${item.name}${count > 0 ? ` <span style="color:var(--yellow)">x${count}</span>` : ''}</div>
            <div style="color:var(--dim);font-size:11px;margin:4px 0">${item.desc}</div>
            <div style="color:${canAfford ? 'var(--yellow)' : 'var(--red)'};font-size:12px">🪙 ${item.price}</div>
          `;
          if (canAfford) {
            card.onclick = () => { this.buyItem(item.id); this.showShop(); };
          }
        }
        grid.appendChild(card);
      }
      section.appendChild(grid);
      el.appendChild(section);
    }

    this.showScreen('shop-screen');
  },

  // ---- UPDATE LOG ----
  changelog: [
    { version: 'v1.4.0', date: '2026-12-12', title: 'POLISH', items: [
      'update log screen + CHANGELOG.md',
      'file split: index.html + style.css + game.js',
      'red FF favicon',
    ]},
    { version: 'v1.3.0', date: '2026-12-12', title: 'META', items: [
      'achievements menu (20 achievements with icons + descriptions)',
      'admin panel (konami: up up down down left right left right right left b a b a)',
      'admin: skip puzzle, auto-solve, unlock all, TAS mode, godmode, remote control',
      'hidden secrets in main menu (two-step reveal)',
      'tutorial visuals with hex byte examples',
      'bugfixes: double-click, menu overflow, mojibake, achievement counter',
    ]},
    { version: 'v1.2.0', date: '2026-12-12', title: 'SPECIAL BYTES', items: [
      '8 special byte types: mine, star penalty, shield, gold, chain, key, fake mine, heal',
      'special bytes shown as emoji icons with colored backgrounds',
      '3 new puzzles: KEYMASTER, GOLD RUSH, CHAIN REACTION, FIELD HOSPITAL',
      'MINEFIELD updated with hidden mines + fake mines',
      'star penalty and gold bonus scoring',
    ]},
    { version: 'v1.1.0', date: '2026-12-12', title: 'EXPANSION', items: [
      'puzzles expanded: 8 to 24',
      'new goal types: mirror, stride, spread, except_range, exactly_range, echo',
      'puzzle grid: 4 columns to 6 columns with scroll',
      'new mechanics: MIRROR, CHECKSUM, DIAGONAL, SCATTER, ECHO, INVERTED, BOMB, GENESIS',
    ]},
    { version: 'v1.0.0', date: '2026-12-12', title: 'GENESIS', items: [
      'initial release - browser game',
      '8 puzzles with star ratings',
      '12-step tutorial with visuals',
      'free roam mode (locked until all puzzles complete)',
      'dark/light theme, background music, sound effects',
      'manual byte editing + double-click randomize',
      'keyboard controls, localStorage save, achievement toasts',
      'particle background, red FF favicon',
    ]},
  ],

  showChangelog() {
    const el = document.getElementById('changelog-content');
    el.innerHTML = '';
    for (const entry of this.changelog) {
      const block = document.createElement('div');
      block.style.cssText = 'margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #2a2a3a';
      
      const header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;gap:12px;margin-bottom:8px';
      header.innerHTML = `
        <span style="color:var(--blue);font-size:16px;font-weight:bold;letter-spacing:2px">${entry.version}</span>
        <span style="color:var(--dim);font-size:12px">${entry.date}</span>
        <span style="color:var(--red);font-size:12px;letter-spacing:3px">${entry.title}</span>
      `;
      block.appendChild(header);
      
      const list = document.createElement('div');
      for (const item of entry.items) {
        const li = document.createElement('div');
        li.style.cssText = 'color:var(--text);font-size:13px;padding:3px 0;padding-left:16px;position:relative';
        li.innerHTML = `<span style="position:absolute;left:0;color:var(--dim)">&gt;</span> ${item}`;
        list.appendChild(li);
      }
      block.appendChild(list);
      el.appendChild(block);
    }
    this.showScreen('changelog-screen');
  },

  resetData() {
    if (!confirm('Are you sure? This will delete ALL progress, stars, achievements, and settings.')) return;
    localStorage.removeItem('hexchaos_save');
    localStorage.removeItem('hexchaos_theme');
    localStorage.removeItem('hexchaos_music');
    localStorage.removeItem('hexchaos_sfx');
    localStorage.removeItem('hexchaos_vol');
    this.completed = Array(this.puzzles.length).fill(false);
    this.stars = Array(this.puzzles.length).fill(0);
    this.achievements = new Set();
    this.updateMenu();
    Sfx.fail();
    alert('All data reset. The chaos begins anew.');
    this.showScreen('title-screen');
  },

  // ---- ACHIEVEMENTS ----
  achievementDefs: {
    tutorial: { name: 'Curious Student', desc: 'Complete the tutorial', icon: '📖' },
    all_solved: { name: 'CHAOS MASTER', desc: 'Complete all 105 puzzles', icon: '👑' },
    perfect_0: { name: 'Flawless Start', desc: '3 stars on First Corruption', icon: '⭐' },
    perfect_1: { name: 'Surgeon', desc: '3 stars on Surgical Strike', icon: '🔪' },
    perfect_2: { name: 'Demolition Expert', desc: '3 stars on Zone Destroyer', icon: '💥' },
    perfect_3: { name: 'Master Detective', desc: '3 stars on Forensics', icon: '🔍' },
    perfect_4: { name: 'Impersonator Pro', desc: '3 stars on Impersonator', icon: '🎭' },
    perfect_5: { name: 'Minefield Walker', desc: '3 stars on Minefield', icon: '💣' },
    perfect_6: { name: 'Precision Surgeon', desc: '3 stars on Precision Repair', icon: '🔧' },
    perfect_7: { name: 'Chaos Grandmaster', desc: '3 stars on Chaos Master', icon: '🌀' },
    perfect_8: { name: 'Mirror Image', desc: '3 stars on Mirror', icon: '🪞' },
    perfect_9: { name: 'Checksum King', desc: '3 stars on Checksum', icon: '🔢' },
    perfect_10: { name: 'Diagonal Dasher', desc: '3 stars on Diagonal', icon: '📐' },
    perfect_11: { name: 'Ghost Hunter', desc: '3 stars on Phantom', icon: '👻' },
    perfect_12: { name: 'Wall Builder', desc: '3 stars on Wall', icon: '🧱' },
    perfect_13: { name: 'Scatterbrain', desc: '3 stars on Scatter', icon: '🌪️' },
    perfect_14: { name: 'Fortress Keeper', desc: '3 stars on Fortress', icon: '🏰' },
    perfect_15: { name: 'Ghost Writer', desc: '3 stars on Ghost', icon: '🖋️' },
    perfect_16: { name: 'Invert Master', desc: '3 stars on Inverted', icon: '🔄' },
    perfect_17: { name: 'Steganography Expert', desc: '3 stars on Stegano', icon: '🔐' },
    perfect_18: { name: 'Bomb Defuser', desc: '3 stars on Bomb', icon: '🧨' },
    perfect_19: { name: 'Echo Chamber', desc: '3 stars on Echo', icon: '🔊' },
    perfect_20: { name: 'Locksmith', desc: '3 stars on Lockpick', icon: '🔐' },
    perfect_21: { name: 'First Byte', desc: '3 stars on Genesis', icon: '🥇' },
    perfect_22: { name: 'Omega Champion', desc: '3 stars on Omega', icon: 'Ω' },
    perfect_23: { name: 'Key Master', desc: '3 stars on Keymaster', icon: '🗝️' },
    perfect_24: { name: 'Gold Digger', desc: '3 stars on Gold Rush', icon: '💰' },
    perfect_25: { name: 'Chain Link', desc: '3 stars on Chain Reaction', icon: '🔗' },
    perfect_26: { name: 'Field Medic', desc: '3 stars on Field Hospital', icon: '🏥' },
    all_perfect: { name: 'PERFECT RUN', desc: '3 stars on every puzzle', icon: '🏆' },
    freeroam_entered: { name: 'Unleashed', desc: 'Enter free roam mode', icon: '🔓' },
    freeroam_corrupt: { name: 'Agent of Chaos', desc: 'Corrupt 50+ bytes in free roam', icon: '🔥' },
    secret_menu: { name: 'Curious Explorer', desc: 'Find the secret in the menu', icon: '👀' },
    admin_found: { name: 'Backdoor', desc: 'Discover the admin panel', icon: '🚪' },
    cheater: { name: 'Nice Try', desc: 'Attempt to skip puzzles without admin', icon: '🙈' },
    byte_editor: { name: 'Hands On', desc: 'Manually edit a byte value', icon: '✋' },
    first_corrupt: { name: 'Point of No Return', desc: 'Corrupt your first byte', icon: '💉' },
    ten_corrupt: { name: 'Corruption Spree', desc: 'Corrupt 10 bytes in one puzzle', icon: '🦠' },
    light_mode: { name: 'Enlightened', desc: 'Switch to light theme', icon: '💡' },
    title_5: { name: 'Persistent Clicker', desc: 'Click the title logo 5 times', icon: '🖱️' },
    title_10: { name: 'Logo Destroyer', desc: 'Click the title logo 10 times', icon: '💥' },
    title_20: { name: 'INSANE', desc: 'Click the title logo 20 times', icon: '🤯' },
    secret_1: { name: 'Dot Hunter', desc: 'Find your first hidden dot', icon: '🔍' },
    secret_3: { name: 'Dot Collector', desc: 'Find 3 hidden dots', icon: '🟣' },
    secret_5: { name: 'ALL DOTS', desc: 'Find all 5 hidden dots', icon: '🟡' },
    gooby_footer: { name: 'THE GOOBY IS ETERNAL', desc: 'Type gooby in the footer hex', icon: '♾️' },
  },
  babyMode: false,
  tasMode: false,
  puzzleTimer: 0,
  timerInterval: null,
  combo: 0,
  maxCombo: 0,
  comboMultiplier: 1,
  godmode: false,
  remoteWs: null,
  konamiBuffer: [],
  konamiCode: ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','ArrowRight','ArrowLeft','b','a','b','a'],

  showAchievements() {
    const list = document.getElementById('ach-list');
    const count = document.getElementById('ach-count');
    const total = Object.keys(this.achievementDefs).length;
    const unlocked = this.achievements.size;
    count.textContent = `${unlocked}/${total} unlocked`;
    list.innerHTML = '';
    for (const [id, def] of Object.entries(this.achievementDefs)) {
      const got = this.achievements.has(id);
      const row = document.createElement('div');
      row.style.cssText = `display:flex;align-items:center;gap:14px;padding:10px 12px;margin-bottom:6px;background:${got ? 'rgba(255,204,68,0.08)' : 'var(--bg2)'};border:1px solid ${got ? 'var(--yellow)' : '#2a2a3a'};opacity:${got ? '1' : '0.4'}`;
      row.innerHTML = `<span style="font-size:24px;filter:${got ? 'none' : 'grayscale(1)'}">${def.icon}</span><div style="flex:1"><div style="color:${got ? 'var(--yellow)' : 'var(--dim)'};font-size:14px;letter-spacing:2px">${def.name}</div><div style="color:var(--dim);font-size:12px;margin-top:2px">${def.desc}</div></div><span style="color:${got ? 'var(--green)' : '#333'};font-size:18px">${got ? '✓' : '✗'}</span>`;
      list.appendChild(row);
    }
    this.showScreen('achievements-screen');
  },

  checkKonami(key) {
    this.konamiBuffer.push(key);
    if (this.konamiBuffer.length > this.konamiCode.length) this.konamiBuffer.shift();
    if (JSON.stringify(this.konamiBuffer) === JSON.stringify(this.konamiCode)) {
      this.konamiBuffer = [];
      this.showAdmin();
    }
  },

  triggerSecret() {
    const el = document.getElementById('menu-secret');
    if (el.dataset.found) return;
    el.dataset.found = '1';
    el.innerHTML = '<span style="color:var(--purple);font-size:12px;letter-spacing:3px;cursor:pointer" onclick="Game.triggerSecret2()">something is hidden here...</span>';
    Sfx.achievement();
    this.unlockAchievement('secret_menu', 'Curious Explorer');
  },

  triggerSecret2() {
    const el = document.getElementById('menu-secret');
    if (el.dataset.found2) return;
    el.dataset.found2 = '1';
    el.innerHTML = '<span style="color:var(--yellow);font-size:14px;letter-spacing:2px;cursor:pointer" onclick="Game.showAdmin()">the gooby is eternal. click to enter.</span>';
    Sfx.achievement();
  },

  showAdmin() {
    const tas = document.getElementById('tas-toggle');
    const god = document.getElementById('godmode-btn');
    if (tas) tas.textContent = `[ TAS: ${this.tasMode ? 'ON' : 'OFF'} ]`;
    if (god) god.textContent = `[ GODMODE: ${this.godmode ? 'ON' : 'OFF'} ]`;
    this.showScreen('admin-screen');
    this.unlockAchievement('admin_found', 'Backdoor');
  },

  adminSkip() {
    if (this.screen === 'game-screen') {
      this.completed[this.current] = true;
      this.stars[this.current] = Math.max(this.stars[this.current], 1);
      this.saveProgress();
      this.nextPuzzle();
    }
    Sfx.achievement();
  },

  adminSolve() {
    if (this.screen !== 'game-screen') return;
    const g = this.puzzles[this.current].goal;
    switch (g.type) {
      case 'exactly': for (let i = 0; i < g.n && i < this.corrupted.length; i++) this.corrupted[i] = (this.original[i] + 1) % 256; break;
      case 'offsets': g.offsets.forEach(i => { if (i < this.corrupted.length) this.corrupted[i] = (this.original[i] + 1) % 256; }); break;
      case 'range': for (let i = g.start; i < g.end && i < this.corrupted.length; i++) this.corrupted[i] = (this.original[i] + 1) % 256; break;
      case 'restore_all': this.corrupted = [...this.original]; break;
      case 'magic': g.bytes.forEach((b, i) => { this.corrupted[i] = b; }); break;
      case 'except': { let c = 0; for (let i = 0; i < this.corrupted.length && c < g.min; i++) { if (!g.protected.includes(i)) { this.corrupted[i] = (this.original[i] + 1) % 256; c++; } } break; }
      case 'restore_offsets': g.offsets.forEach(i => { this.corrupted[i] = this.original[i]; }); break;
    }
    this.renderHex();
    Sfx.achievement();
  },

  adminUnlockAll() {
    this.completed = Array(this.puzzles.length).fill(true);
    this.stars = Array(this.puzzles.length).fill(3);
    this.saveProgress();
    this.updateMenu();
    Sfx.achievement();
  },

  toggleBaby() {
    this.babyMode = !this.babyMode;
    localStorage.setItem('hexchaos_baby', this.babyMode ? 'on' : 'off');
    document.getElementById('baby-toggle').textContent = `[ BABY MODE: ${this.babyMode ? 'ON' : 'OFF'} ]`;
    if (this.screen === 'game-screen') this.renderHex();
    Sfx.click();
  },

  toggleTas() {
    this.tasMode = !this.tasMode;
    document.getElementById('tas-toggle').textContent = `[ TAS: ${this.tasMode ? 'ON' : 'OFF'} ]`;
    Sfx.click();
  },

  adminGodmode() {
    this.godmode = !this.godmode;
    document.getElementById('godmode-btn').textContent = `[ GODMODE: ${this.godmode ? 'ON' : 'OFF'} ]`;
    if (this.godmode) this.attemptsLeft = 999;
    Sfx.click();
  },

  adminRemoteToggle() {
    const s = document.getElementById('remote-settings');
    const b = document.getElementById('remote-btn');
    const vis = s.style.display !== 'none';
    s.style.display = vis ? 'none' : 'block';
    b.textContent = `[ REMOTE: ${vis ? 'OFF' : 'ON'} ]`;
    Sfx.click();
  },

  adminRemoteConnect() {
    const url = document.getElementById('remote-url').value;
    const st = document.getElementById('remote-status');
    if (!url) { st.textContent = 'enter a websocket url'; return; }
    try {
      this.remoteWs = new WebSocket(url);
      this.remoteWs.onopen = () => { st.textContent = 'connected'; st.style.color = 'var(--green)'; };
      this.remoteWs.onclose = () => { st.textContent = 'disconnected'; st.style.color = 'var(--dim)'; };
      this.remoteWs.onerror = () => { st.textContent = 'error'; st.style.color = 'var(--red)'; };
      this.remoteWs.onmessage = (e) => {
        try {
          const cmd = JSON.parse(e.data);
          if (cmd.action === 'corrupt' && typeof cmd.offset === 'number') { this.corrupted[cmd.offset] = cmd.value || Math.floor(Math.random() * 256); this.renderHex(); }
          if (cmd.action === 'submit') this.submitPuzzle();
          if (cmd.action === 'reset') this.resetPuzzle();
        } catch {}
      };
    } catch (e) { st.textContent = 'failed: ' + e.message; st.style.color = 'var(--red)'; }
  },

  adminShowBytes() {
    document.querySelectorAll('.hex-offset').forEach(el => { el.style.color = el.style.color ? '' : 'var(--yellow)'; });
    Sfx.click();
  },

  unlockAchievement(id, name) {
    if (this.achievements.has(id)) return;
    this.achievements.add(id);
    this.saveProgress();
    Sfx.achievement();
    
    const toast = document.getElementById('toast');
    document.getElementById('toast-title').textContent = 'ACHIEVEMENT UNLOCKED';
    document.getElementById('toast-msg').textContent = name;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  },

  // ---- KEYBOARD ----
  onKey(e) {
    // Konami code check
    if (typeof this.checkKonami === 'function') this.checkKonami(e.key);
    
    if (this.screen === 'game-screen') {
      if (e.key === 'Enter') {
        const editEl = document.getElementById('byte-edit');
        if (editEl.style.display !== 'none') {
          this.applyByteEdit();
        } else {
          this.submitPuzzle();
        }
      }
      if (e.key === 'r' || e.key === 'R') this.resetPuzzle();
      if (e.key === 'Escape') this.quitPuzzle();
      if (e.key === 'ArrowLeft' && this.selected !== null) {
        this.selected = Math.max(0, this.selected - 1);
        this.renderHex();
      }
      if (e.key === 'ArrowRight' && this.selected !== null) {
        this.selected = Math.min(this.corrupted.length - 1, this.selected + 1);
        this.renderHex();
      }
      if ((e.key === 'x' || e.key === 'X') && this.selected !== null) {
        this.corrupted[this.selected] = Math.floor(Math.random() * 256);
        this.renderHex();
        Sfx.corrupt();
      }
    }
    if (this.screen === 'tutorial-screen') {
      if (e.key === 'ArrowRight' || e.key === 'Enter') this.tutNext();
      if (e.key === 'ArrowLeft') this.tutBack();
      if (e.key === 'Escape') this.showScreen('title-screen');
    }
    if (this.screen === 'puzzle-screen' && e.key === 'Escape') {
      this.showScreen('title-screen');
    }
  },
};

// range slider display
document.addEventListener('input', (e) => {
  if (e.target.id === 'fr-count') {
    document.getElementById('fr-count-val').textContent = e.target.value;
  }
});

// drag & drop for free roam
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => {
  e.preventDefault();
  if (Game.screen !== 'freeroam-screen') return;
  const file = e.dataTransfer.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    Game.frPath = file.name;
    Game.frName = file.name;
    Game.frOriginal = [...new Uint8Array(reader.result)];
    Game.frCorrupted = [...Game.frOriginal];
    Game.frSelected = null;
    document.getElementById('fr-filename').textContent = file.name;
    document.getElementById('fr-controls').style.display = 'flex';
    Game.renderFrHex();
    Sfx.click();
  };
  reader.readAsArrayBuffer(file);
});

// Boot
Game.init();
Game.applyTheme();

// Graph canvas events
document.addEventListener('DOMContentLoaded', () => {
  const ge = document.getElementById('graph-editor');
  if (ge) {
    ge.addEventListener('click', (e) => Game.onGraphClick(e));
    ge.addEventListener('mousemove', (e) => Game.onGraphMove(e));
  }
});
// Also bind if DOM already loaded
setTimeout(() => {
  const ge = document.getElementById('graph-editor');
  if (ge) {
    ge.addEventListener('click', (e) => Game.onGraphClick(e));
    ge.addEventListener('mousemove', (e) => Game.onGraphMove(e));
  }
}, 100);
if (localStorage.getItem('hexchaos_music') === 'on') {
  // Auto-start music on first user interaction
  const startMusicOnInteract = () => {
    Game.startMusic();
    document.removeEventListener('click', startMusicOnInteract);
    document.removeEventListener('keydown', startMusicOnInteract);
  };
  document.addEventListener('click', startMusicOnInteract);
  document.addEventListener('keydown', startMusicOnInteract);
}

