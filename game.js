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
    'files are made of <span class="highlight">bytes</span>: values from <span st