// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
// SOUND ENGINE (Web Audio API)
// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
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

// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
// PARTICLE BACKGROUND
// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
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

// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
// GAME LOGIC
// ΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉΓòÉ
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
    'complete all 8 puzzles to unlock <span class="highlight">FREE ROAM</span><br><br><span style="color:var(--dim);font-size:13px">open any file, corrupt it, save it, launch it</span>',
    'the chaos awaits, agent. <span class="highlight">good luck.</span>',
  ],

  achievements: new Set(),

  init() {
    this.loadProgress();
    this.buildPuzzles();
    this.updateMenu();
    Particles.init();
    document.addEventListener('keydown', (e) => this.onKey(e));
  },

  loadProgress() {
    try {
      const s = JSON.parse(localStorage.getItem('hexchaos_save') || '{}');
      this.completed = s.completed || Array(8).fill(false);
      this.stars = s.stars || Array(8).fill(0);
      this.achievements = new Set(s.achievements || []);
    } catch {
      this.completed = Array(8).fill(false);
      this.stars = Array(8).fill(0);
    }
  },

  saveProgress() {
    localStorage.setItem('hexchaos_save', JSON.stringify({
      completed: this.completed,
      stars: this.stars,
      achievements: [...this.achievements],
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
        hint: 'the offset column shows positions - corrupt exactly those 3, nothing else',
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
        hint: 'offsets 0, 4, and 8 are PROTECTED (shown in purple) - corrupt any other 5+ bytes',
        data: pad('PROTECT THESE: xxx KEEP SAFE'),
        goal: { type: 'except', min: 5, protected: [0, 4, 8] },
        attempts: 5, diff: 4,
      },
      {
        title: 'PRECISION REPAIR',
        desc: 'Restore ONLY offsets 2, 7, 15, 22 - leave other corruption alone',
        hint: 'some bytes are pre-corrupted - only fix the 4 specified offsets',
        data: (() => {
          const a = pad('FIX ONLY THE DAMAGED PARTS OF THIS FILE');
          [2, 7, 15, 22].forEach(i => a[i] ^= 0xAA);
          return a;
        })(),
        goal: { type: 'restore_offsets', offsets: [2, 7, 15, 22] },
        attempts: 5, diff: 4,
      },
      {
        title: 'CHAOS MASTER',
        desc: 'Corrupt exactly 8 bytes. No more, no less.',
        hint: 'the final challenge. 8 bytes. precise chaos.',
        data: pad('FINAL TEST: can you corrupt exactly 8 bytes???'),
        goal: { type: 'exactly', n: 8 },
        attempts: 4, diff: 5,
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
    document.getElementById('puzzle-progress').textContent = `${done}/8 complete`;
    document.getElementById('ach-progress').textContent = `${this.achievements.size} unlocked`;
    const btn = document.getElementById('freeroam-btn');
    if (done === 8) {
      btn.classList.remove('locked');
      document.getElementById('freeroam-hint').textContent = 'all puzzles solved!';
    }
  },

  // ΓöÇΓöÇ TUTORIAL ΓöÇΓöÇ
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

  // ΓöÇΓöÇ PUZZLE SELECT ΓöÇΓöÇ
  showPuzzles() {
    const grid = document.getElementById('puzzle-grid');
    grid.innerHTML = '';
    this.puzzles.forEach((p, i) => {
      const unlocked = i === 0 || this.completed[i - 1];
      const card = document.createElement('div');
      card.className = 'puzzle-card' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="num">${unlocked ? (i + 1) : '???'}</div>
        <div class="stars">${'Γÿà'.repeat(this.stars[i])}${'Γÿå'.repeat(3 - this.stars[i])}</div>
        <div class="diff">${'ΓùÅ'.repeat(p.diff)}</div>
        <div class="title">${unlocked ? p.title : 'LOCKED'}</div>
      `;
      if (unlocked) card.onclick = () => { Sfx.click(); this.startPuzzle(i); };
      grid.appendChild(card);
    });
    this.showScreen('puzzle-screen');
  },

  // ΓöÇΓöÇ PUZZLE PLAYING ΓöÇΓöÇ
  startPuzzle(id) {
    this.current = id;
    const p = this.puzzles[id];
    this.original = [...p.data];
    this.corrupted = [...p.data];
    this.attemptsLeft = p.attempts;
    this.attemptsUsed = 0;
    this.selected = null;

    document.getElementById('game-title').textContent = p.title;
    document.getElementById('game-desc').textContent = p.desc;
    document.getElementById('game-hint').innerHTML = 'hint: ' + p.hint;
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
        byte.className = 'hex-byte';
        if (this.original[pos] !== this.corrupted[pos]) byte.classList.add('changed');
        if (this.selected === pos) byte.classList.add('selected');
        if (isProtected.includes(pos)) byte.classList.add('protected');
        byte.textContent = this.corrupted[pos].toString(16).toUpperCase().padStart(2, '0');
        byte.onclick = (e) => { 
          if (e.detail === 2) return; // ignore if double-click
          this.selected = pos; this.renderHex(); Sfx.click();
          // Show manual edit input
          const editEl = document.getElementById('byte-edit');
          const input = document.getElementById('byte-input');
          editEl.style.display = 'inline';
          input.value = this.corrupted[pos].toString(16).toUpperCase().padStart(2, '0');
          input.focus();
          input.select();
        };
        byte.ondblclick = (e) => {
          e.preventDefault();
          // TAS mode: corrupt to correct value
          if (this.tasMode) {
            const p = this.puzzles[this.current];
            const g = p.goal;
            let correct = false;
            if (g.type === 'offsets' && g.offsets.includes(pos)) correct = true;
            if (g.type === 'range' && pos >= g.start && pos < g.end) correct = true;
            if (g.type === 'exactly' && pos < g.n) correct = true;
            if (g.type === 'except' && !g.protected.includes(pos)) correct = true;
            if (g.type === 'magic' && pos < g.bytes.length) { this.corrupted[pos] = g.bytes[pos]; this.selected = pos; this.renderHex(); Sfx.corrupt(); return; }
            if (correct) {
              this.corrupted[pos] = (this.original[pos] + 1) % 256;
            } else {
              this.corrupted[pos] = this.original[pos];
            }
          } else {
            this.corrupted[pos] = Math.floor(Math.random() * 256);
          }
          this.selected = pos;
          this.renderHex();
          Sfx.corrupt();
          // Achievement: first corrupt
          this.unlockAchievement('first_corrupt', 'Point of No Return');
          // Achievement: ten corrupt
          if (this.getDiff().length >= 10) this.unlockAchievement('ten_corrupt', 'Corruption Spree');
          this.setStatus(`corrupted byte at offset 0x${pos.toString(16).toUpperCase()}`);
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
    }
    return false;
  },

  submitPuzzle() {
    if (this.checkGoal()) {
      const stars = this.attemptsUsed === 0 ? 3 : this.attemptsUsed <= 2 ? 2 : 1;
      this.completed[this.current] = true;
      this.stars[this.current] = Math.max(this.stars[this.current], stars);
      this.saveProgress();
      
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
        Sfx.fail();
        this.showResult(false, 0);
      } else {
        Sfx.fail();
        const diff = this.getDiff();
        this.setStatus(`wrong - ${diff.length} bytes changed, ${this.attemptsLeft} attempts left`, true);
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
      starsEl.textContent = 'Γÿà'.repeat(stars) + 'Γÿå'.repeat(3 - stars);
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
    this.showPuzzles();
  },

  resetPuzzle() {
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
    const val = parseInt(input.value, 16);
    if (isNaN(val) || val < 0 || val > 255) {
      this.setStatus('invalid hex value (00-FF)', true);
      return;
    }
    this.corrupted[this.selected] = val;
    this.renderHex();
    Sfx.corrupt();
    this.unlockAchievement('byte_editor', 'Hands On');
    this.setStatus(`set byte at 0x${this.selected.toString(16).toUpperCase()} to 0x${val.toString(16).toUpperCase().padStart(2, '0')}`);
  },

  // ΓöÇΓöÇ FREE ROAM ΓöÇΓöÇ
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

  // ΓöÇΓöÇ SETTINGS ΓöÇΓöÇ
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
      this.music = new Audio('file:///D:/Cube/void-records-2/tracks/m14-Bbndg5jgeCI.webm');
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

  // ΓöÇΓöÇ ACHIEVEMENTS ΓöÇΓöÇ
  achievementDefs: {
    tutorial: { name: 'Curious Student', desc: 'Complete the tutorial', icon: '📖' },
    all_solved: { name: 'CHAOS MASTER', desc: 'Complete all 8 puzzles', icon: '👑' },
    perfect_0: { name: 'Flawless Start', desc: '3 stars on First Corruption', icon: '⭐' },
    perfect_1: { name: 'Surgeon', desc: '3 stars on Surgical Strike', icon: '🔪' },
    perfect_2: { name: 'Demolition Expert', desc: '3 stars on Zone Destroyer', icon: '💥' },
    perfect_3: { name: 'Master Detective', desc: '3 stars on Forensics', icon: '🔍' },
    perfect_4: { name: 'Impersonator Pro', desc: '3 stars on Impersonator', icon: '🎭' },
    perfect_5: { name: 'Minefield Walker', desc: '3 stars on Minefield', icon: '💣' },
    perfect_6: { name: 'Precision Surgeon', desc: '3 stars on Precision Repair', icon: '🔧' },
    perfect_7: { name: 'Chaos Grandmaster', desc: '3 stars on Chaos Master', icon: '🌀' },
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
  },
  tasMode: false,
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

  // ΓöÇΓöÇ KEYBOARD ΓöÇΓöÇ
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

// boot
Game.init();
Game.applyTheme();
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

