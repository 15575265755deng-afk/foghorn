/* 雾笛 · Foghorn — 一夜灯塔值守 */
(function () {
'use strict';
var W = 1280, H = 720;
var Q = new URLSearchParams(location.search);
var SPEED = +Q.get('speed') || 1;
var seed = +Q.get('seed') || ((Date.now() % 1000003) + 7);
function rng() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function rand(a, b) { return a + (b - a) * rng(); }
function pick(a) { return a[Math.floor(rng() * a.length)]; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function lerp(a, b, t) { return a + (b - a) * t; }
var FONT = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","Noto Serif SC",serif';
function F(px, w) { return (w || 'normal') + ' ' + px + 'px ' + FONT; }

var cv = document.getElementById('c'), ctx = cv.getContext('2d');
var SC = 1, DPR = 1, ROT = false;
function resize() {
  var vw = innerWidth, vh = innerHeight; ROT = vh > vw * 1.1;
  var ew = ROT ? vh : vw, eh = ROT ? vw : vh;
  SC = Math.min(ew / W, eh / H); DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * SC * DPR); cv.height = Math.round(H * SC * DPR);
  cv.style.width = (W * SC) + 'px'; cv.style.height = (H * SC) + 'px';
  cv.style.transform = 'translate(-50%,-50%)' + (ROT ? ' rotate(90deg)' : '');
}
addEventListener('resize', resize); resize();
function toLogical(e) {
  var r = cv.getBoundingClientRect(); var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  var dx = e.clientX - cx, dy = e.clientY - cy, u, v;
  if (ROT) { u = dy / SC; v = -dx / SC; } else { u = dx / SC; v = dy / SC; }
  return { x: W / 2 + u, y: H / 2 + v };
}

/* ---------------- 数据 ---------------- */
var LOG0 = [
  { id: 'haiyan', name: '海燕号', type: '渔船', kind: 'fish', masts: 1, funnels: 0, horn: '.-', eta: 45 },
  { id: 'changgeng', name: '长庚轮', type: '货轮', kind: 'cargo', masts: 2, funnels: 1, horn: '-..', eta: 120 },
  { id: 'bailu', name: '白鹭号', type: '邮船', kind: 'mail', masts: 1, funnels: 2, horn: '--.', eta: 172 },
  { id: 'fusheng', name: '福生号', type: '渔船', kind: 'fish', masts: 1, funnels: 0, horn: '..-', eta: 272, telegram: 190 },
  { id: 'ningyuan', name: '宁远轮', type: '货轮', kind: 'cargo', masts: 3, funnels: 1, horn: '-.-', eta: 322 },
  { id: 'qingping', name: '青萍号', type: '帆船', kind: 'sail', masts: 2, funnels: 0, horn: '.--', eta: 382 },
  { id: 'dongsheng', name: '东升轮', type: '拖船', kind: 'tug', masts: 0, funnels: 1, horn: '-.', eta: 452 },
  { id: 'guiyan', name: '归雁号', type: '渔船', kind: 'fish', masts: 1, funnels: 0, horn: '..', eta: 522 },
  { id: 'chenxing', name: '晨星号', type: '邮船', kind: 'mail', masts: 2, funnels: 2, horn: '---', eta: 572 }
];
var MIM0 = [
  { t: 58, copy: 'changgeng', n: 2 },
  { t: 150, copy: '@docked', n: 1 },
  { t: 222, copy: 'fusheng', n: 1 },
  { t: 300, copy: 'ningyuan', force: 'masts' },
  { t: 350, copy: 'qingping', force: 'echo' },
  { t: 418, copy: 'dongsheng', n: 1 },
  { t: 484, copy: 'guiyan', n: 1, near: true }
];
var APPROACH = 38, WAITD = 0.38, GUIDE_NEED = 9, GUIDE_T = 16, PATIENCE = 42, MPATIENCE = 30;
var HARBOR = { x: 196, y: 604 };
var BEAM_O = { x: 560, y: 790 };
var LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

var S;
function newGame() {
  var log = LOG0.map(function (s) { var o = {}; for (var k in s) o[k] = s[k]; o.eta = s.eta + Math.round(rand(-2, 2)) * 4; o.status = 'pending'; o.when = null; o.spawned = false; return o; });
  log[0].eta = 45;
  S = {
    scr: 'title', t: 0, rt: 0, fog: .4, coal: 125, wake: 100, tea: 3, lamp: false, beamA: -1.9, beamOn: 0,
    log: log, mim: MIM0.map(function (m) { var o = {}; for (var k in m) o[k] = m[k]; o.t += Math.round(rand(-3, 3)); return o; }),
    returns: [], vis: [], sel: null, vid: 0, li: 0, msgs: [], night: [], pending: [], hornCD: 0, hornT: -9,
    landed: 0, figures: [], scope: false, book: false, telegramDone: false, nextPhantom: 0, mimicCount: 0,
    hints: {}, endT: 0, ending: null, blink: 0, flash: 0, bot: Q.get('bot') || '', hist: []
  };
}
newGame();

function logById(id) { for (var i = 0; i < S.log.length; i++) if (S.log[i].id === id) return S.log[i]; return null; }
function clock(t) { var m = Math.floor(20 * 60 + t) % (24 * 60); var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
function msg(text, col) { S.msgs.push({ text: text, rt: S.rt, col: col || '#c9d3d8' }); if (S.msgs.length > 6) S.msgs.shift(); }
function note(text) { S.night.push({ t: S.t, text: text }); }
function hint(key, text) { if (S.hints[key]) return; S.hints[key] = 1; msg(text, '#e8c98a'); }

/* ---------------- 船与伪装 ---------------- */
function specFrom(src) { return { kind: src.kind, masts: src.masts, funnels: src.funnels, horn: src.horn, mirror: false, echo: false, copyOf: src.id, disc: [] }; }
function altHorn(h) {
  for (var k = 0; k < 20; k++) {
    var r = rng(), out;
    if (r < .6) { var i = Math.floor(rng() * h.length); out = h.substr(0, i) + (h[i] === '.' ? '-' : '.') + h.substr(i + 1); }
    else if (r < .8 && h.length < 4) out = h + (rng() < .5 ? '.' : '-');
    else if (h.length > 2) out = h.substr(0, h.length - 1);
    else out = (rng() < .5 ? '.' : '-') + h;
    if (out !== h && out !== '-') return out;
  }
  return h + '.';
}
function makeDisguise(src, n, force) {
  var sp = specFrom(src);
  var opts = ['masts', 'funnels', 'lights', 'horn'];
  var chosen = force ? [force] : shuffle(opts).slice(0, n || 1);
  chosen.forEach(function (c) {
    if (c === 'masts') { sp.masts = src.masts === 0 ? 1 : src.masts === 3 ? 2 : (rng() < .5 ? src.masts + 1 : src.masts - 1); }
    if (c === 'funnels') { sp.funnels = src.funnels === 0 ? 1 : src.funnels === 2 ? 1 : (rng() < .5 ? 2 : 0); }
    if (c === 'lights') sp.mirror = true;
    if (c === 'horn') sp.horn = altHorn(src.horn);
    if (c === 'echo') sp.echo = true;
  });
  sp.disc = chosen;
  return sp;
}
function activeVis() { return S.vis.filter(function (v) { return v.state === 'approach' || v.state === 'wait' || v.state === 'guided'; }); }
function pickBearing(near) {
  if (near != null) return clamp(near + (rng() < .5 ? -1 : 1) * rand(.14, .2), -.9, .9);
  var best = 0, bd = -1;
  for (var k = 0; k < 14; k++) {
    var b = rand(-.85, .85), md = 9;
    activeVis().forEach(function (v) { md = Math.min(md, Math.abs(v.bearing - b)); });
    if (md > bd) { bd = md; best = b; }
    if (md > .3) break;
  }
  return best;
}
function spawn(spec, real, src, near) {
  var v = { id: ++S.vid, letter: LETTERS[S.li++ % LETTERS.length], spec: spec, real: real, src: src, bearing: pickBearing(near), d: 1, state: 'approach', wait: 0, prog: 0,
    nextCall: S.t + rand(6, 14), heard: null, ring: 0, born: S.t, ph: rng() * 6.28, alpha: 0, warned: false };
  S.vis.push(v);
  if (!real) S.mimicCount++;
  return v;
}

/* ---------------- 音频 ---------------- */
var AC = null, master = null, NB = null, muted = false;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
  master = AC.createGain(); master.gain.value = muted ? 0 : .85; master.connect(AC.destination);
  var len = AC.sampleRate * 4; NB = AC.createBuffer(1, len, AC.sampleRate); var d = NB.getChannelData(0), last = 0;
  for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = last * 3.2; }
  // 海浪
  var s1 = AC.createBufferSource(); s1.buffer = NB; s1.loop = true;
  var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  var g1 = AC.createGain(); g1.gain.value = .22;
  var lfo = AC.createOscillator(); lfo.frequency.value = .11; var lg = AC.createGain(); lg.gain.value = .14; lfo.connect(lg); lg.connect(g1.gain);
  s1.connect(lp); lp.connect(g1); g1.connect(master); s1.start(); lfo.start();
  // 风
  var s2 = AC.createBufferSource(); s2.buffer = NB; s2.loop = true; s2.playbackRate.value = 1.7;
  var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .8;
  var g2 = AC.createGain(); g2.gain.value = .035;
  var lfo2 = AC.createOscillator(); lfo2.frequency.value = .07; var lg2 = AC.createGain(); lg2.gain.value = .03; lfo2.connect(lg2); lg2.connect(g2.gain);
  var lfo3 = AC.createOscillator(); lfo3.frequency.value = .05; var lg3 = AC.createGain(); lg3.gain.value = 300; lfo3.connect(lg3); lg3.connect(bp.frequency);
  s2.connect(bp); bp.connect(g2); g2.connect(master); s2.start(); lfo2.start(); lfo3.start();
}
function setMute(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .85, AC.currentTime, .05); }
function tone(freqs, t0, dur, gain, lpf, wob, type, drop) {
  if (!AC) return;
  var out = AC.createGain(); out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(gain, t0 + Math.min(.12, dur * .3));
  out.gain.setValueAtTime(gain, t0 + dur - .05);
  out.gain.exponentialRampToValueAtTime(.0005, t0 + dur + .45);
  var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lpf; f.Q.value = 1.2;
  f.connect(out); out.connect(master);
  freqs.forEach(function (fr, i) {
    var o = AC.createOscillator(); o.type = type || 'sawtooth'; o.frequency.setValueAtTime(fr, t0);
    if (drop) { o.frequency.setValueAtTime(fr, t0 + dur * .62); o.frequency.linearRampToValueAtTime(fr * .76, t0 + dur * .7); }
    o.detune.value = (i - 1) * 6;
    if (wob) { var l = AC.createOscillator(); l.frequency.value = 5.3 + i * .7; var lg = AC.createGain(); lg.gain.value = fr * .035; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + .6); }
    o.connect(f); o.start(t0); o.stop(t0 + dur + .6);
  });
}
function sfxFoghorn() { if (!AC) return; tone([87, 130.5, 174], AC.currentTime + .02, 2.3, .34, 620, false, 'sawtooth', true); }
var KFREQ = { fish: 262, cargo: 128, mail: 196, sail: 311, tug: 165 };
function sfxShip(v, pat) {
  if (!AC) return;
  var base = (KFREQ[v.spec.kind] || 180) * (v.real ? 1 : 1.015), t = AC.currentTime + .05;
  var g = .26 * (1 - v.d * .65), lp = 1500 - v.d * 1000;
  for (var i = 0; i < pat.length; i++) {
    var long = pat[i] === '-', du = long ? .85 : .28;
    tone([base, base * 1.5], t, du, g, lp, !v.real, 'sawtooth');
    t += du + .3;
  }
}
function sfxBell() { if (!AC) return; var t = AC.currentTime; [1, 2.76, 5.4].forEach(function (m, i) { var o = AC.createOscillator(); o.frequency.value = 520 * m; var g = AC.createGain(); g.gain.setValueAtTime(.12 / (i + 1), t); g.gain.exponentialRampToValueAtTime(.0004, t + 2.4); o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.5); }); }
function sfxTelegram() { if (!AC) return; var t = AC.currentTime + .05; '.-..-.--..'.split('').forEach(function (c) { var du = c === '-' ? .16 : .06; var o = AC.createOscillator(); o.type = 'square'; o.frequency.value = 1100; var g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .005); g.gain.setValueAtTime(.05, t + du); g.gain.linearRampToValueAtTime(0, t + du + .01); o.connect(g); g.connect(master); o.start(t); o.stop(t + du + .02); t += du + .07; }); }
function noiseBurst(t, dur, f, g) { if (!AC) return; var s = AC.createBufferSource(); s.buffer = NB; var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; var gg = AC.createGain(); gg.gain.setValueAtTime(g, t); gg.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(lp); lp.connect(gg); gg.connect(master); s.start(t, Math.random() * 3); s.stop(t + dur + .05); }
function sfxKnock() { if (!AC) return; var t = AC.currentTime + .3; for (var i = 0; i < 3; i++) { noiseBurst(t + i * .42, .18, 180, .9); var o = AC.createOscillator(); o.frequency.setValueAtTime(90, t + i * .42); o.frequency.exponentialRampToValueAtTime(40, t + i * .42 + .15); var g = AC.createGain(); g.gain.setValueAtTime(.4, t + i * .42); g.gain.exponentialRampToValueAtTime(.001, t + i * .42 + .2); o.connect(g); g.connect(master); o.start(t + i * .42); o.stop(t + i * .42 + .25); } }
function sfxWreck() { if (!AC) return; var t = AC.currentTime; noiseBurst(t, 2.6, 260, .7); tone([55, 58], t + .2, 1.6, .12, 300, true, 'triangle'); }
function sfxLamp(on) { if (!AC) return; var t = AC.currentTime; noiseBurst(t, .08, 3000, .25); if (on) tone([60], t, .5, .08, 200, false, 'sine'); }

/* ---------------- 环境 ---------------- */
function fogAt(t) { var base = .32 + .5 * Math.pow(Math.sin(Math.PI * clamp((t - 60) / 480, 0, 1)), 1.4); return clamp(base + .06 * Math.sin(t / 23) + .04 * Math.sin(t / 7.3), .2, .92); }
function bearingName(b) { return b < -.6 ? '西北' : b < -.2 ? '北偏西' : b < .2 ? '正北' : b < .6 ? '北偏东' : '东北'; }
function vpos(v) {
  var dd = clamp(v.d, 0, 1), k = Math.pow(dd, .75), far = 470 + v.bearing * 400;
  var x = lerp(HARBOR.x, far, k), y = 330 + Math.pow(1 - dd, 1.5) * 272;
  y += Math.sin(S.rt * 1.3 + v.ph) * (1 - v.d) * 2.2;
  return { x: x, y: y };
}
function beamAngleTo(p) { return Math.atan2(p.y - BEAM_O.y, p.x - BEAM_O.x); }

/* ---------------- 操作 ---------------- */
function alive(v) { return v && (v.state === 'approach' || v.state === 'wait' || v.state === 'phantom'); }
function doHorn() {
  if (S.scr !== 'play') return;
  if (S.rt < S.hornCD) return;
  S.hornCD = S.rt + 5; S.hornT = S.rt; sfxFoghorn();
  S.vis.forEach(function (v) {
    if ((v.state === 'approach' || v.state === 'wait') && v.d < .97) {
      S.pending.push({ at: S.rt + 2.6 + v.d * 1.6 + rand(0, .5), v: v, pat: v.spec.echo ? '-' : v.spec.horn, reply: true });
    }
  });
  hint('horn1', '雾笛响过，听回应。每条船的号笛不同，对照日志。');
}
function hear(v, pat) {
  var p = clamp((62 - S.wake) / 85, 0, .45) + v.d * .14 + S.fog * .06;
  var out = '';
  for (var i = 0; i < pat.length; i++) out += rng() < p ? '?' : pat[i];
  v.heard = { pat: out, t: S.t }; v.ring = 1;
  sfxShip(v, pat);
}
function toggleLamp() {
  if (S.scr !== 'play') return;
  if (S.lamp) { S.lamp = false; sfxLamp(false); return; }
  if (S.coal <= 0) { msg('煤仓空了。', '#d98a6a'); return; }
  if (!alive(S.sel)) { msg('先在海上选中一个光点，灯才知道往哪照。', '#e8c98a'); return; }
  S.lamp = true; sfxLamp(true);
  if (S.sel.d > .78) msg('它还太远，灯照不到。等它近一些。', '#e8c98a');
}
function drinkTea() {
  if (S.scr !== 'play' || S.tea <= 0) return;
  S.tea--; S.wake = Math.min(100, S.wake + 30); msg('一杯浓茶下肚，眼睛清楚了些。', '#c9d3d8');
}
function select(v) { if (S.sel !== v) { S.sel = v; hint('sel1', '选中了光点 ' + v.letter + '。点右边的圆镜放大看它，按「鸣笛」听它的回应。'); } }

/* ---------------- 更新 ---------------- */
function update(dt) {
  S.rt += dt;
  if (S.scr === 'end' || S.scr === 'title') return;
  if (S.scr === 'ending') { S.endT += dt; if (S.endT > 2.4) S.scr = 'end'; return; }
  var dm = dt * SPEED; S.t += dm;
  S.fog = fogAt(S.t);
  S.wake -= dm * (S.t > 300 ? .23 : .19);
  if (S.flash > 0) S.flash -= dt;
  // 打盹
  if (S.wake < 28) { if (S.blink <= 0 && rng() < dt * (.06 + (28 - S.wake) * .01)) S.blink = .5 + (28 - S.wake) * .03; }
  if (S.blink > 0) S.blink -= dt;
  if (S.lamp) {
    S.coal -= dm; if (S.coal <= 0) { S.coal = 0; S.lamp = false; msg('煤烧光了，灯熄了。', '#d98a6a'); note('煤烧光了，后半夜灯塔是暗的。'); }
    if (!alive(S.sel)) { S.lamp = false; }
  }
  S.beamOn = clamp(S.beamOn + (S.lamp ? dt * 3 : -dt * 2), 0, 1);
  if (alive(S.sel)) { var ta = beamAngleTo(vpos(S.sel)); S.beamA += (ta - S.beamA) * Math.min(1, dt * 5); }
  // 电报
  S.log.forEach(function (s) {
    if (s.telegram && !S.telegramDone && S.t >= s.telegram) { S.telegramDone = true; sfxTelegram(); msg('电报：「' + s.name + '」因雾迟归，约 ' + clock(s.eta) + ' 到港。已补进日志。', '#9fd0e0'); note('收到电报：「' + s.name + '」迟归，补入日志。'); }
    if (!s.spawned && S.t >= s.eta - APPROACH - 2) { s.spawned = true; spawn(specFrom(s), true, s); }
  });
  // 冒充者
  S.mim.forEach(function (m) {
    if (m.done || S.t < m.t) return; m.done = true;
    var src = null, n = m.n || 1, force = m.force, near = null;
    if (m.copy === '@docked') {
      var dk = S.log.filter(function (s) { return s.status !== 'pending'; });
      if (dk.length) { src = dk[0]; n = 0; } else { src = pick(S.log.filter(function (s) { return !s.telegram; })); }
    } else src = logById(m.copy);
    var sp = n === 0 && !force ? specFrom(src) : makeDisguise(src, n, force);
    if (n === 0 && !force) sp.disc = ['docked'];
    if (m.near) { var real = S.vis.filter(function (v) { return v.real && v.src === src; })[0]; if (real) near = real.bearing; }
    spawn(sp, false, src, near);
  });
  S.returns = S.returns.filter(function (r) {
    if (S.t < r.t) return true;
    var pool = S.log.filter(function (s) { return S.telegramDone || !s.telegram; });
    var src = pick(pool); spawn(makeDisguise(src, 1), false, src); return false;
  });
  // 幻觉
  if (S.wake < 40 && S.t > S.nextPhantom) {
    S.nextPhantom = S.t + rand(18, 30);
    var ph = spawn({ kind: 'fish', masts: 0, funnels: 0, horn: '', disc: [] }, false, null); S.mimicCount--;
    ph.state = 'phantom'; ph.d = rand(.45, .75); ph.life = rand(9, 14);
  }
  // 光束命中
  var hits = {};
  if (S.lamp && S.beamOn > .6) {
    S.vis.forEach(function (v) {
      if (v.state !== 'approach' && v.state !== 'wait') return;
      var a = beamAngleTo(vpos(v)); if (Math.abs(a - S.beamA) < (v === S.sel ? .08 : .035)) hits[v.id] = 1;
    });
  }
  S.vis.forEach(function (v) {
    if (v.state !== 'leave') v.alpha = Math.min(1, v.alpha + dt * .5);
    if (v.ring > 0) v.ring -= dt * .5;
    if (v.state === 'phantom') { v.life -= dm; if (v.life <= 0) { v.state = 'gone'; if (S.sel === v) { msg('光点 ' + v.letter + ' 不见了——那里什么也没有，是你看花了眼。', '#9aa6ad'); } } return; }
    if (v.state === 'approach') { v.d -= dm * (1 - WAITD) / APPROACH; if (v.d <= WAITD) { v.d = WAITD; v.state = 'wait'; v.wait = 0; hint('wait1', '光点 ' + v.letter + ' 在礁区外停下了，在等灯。确认是真船，就打开引航灯照住它。'); } }
    else if (v.state === 'wait') {
      v.wait += dm;
      var pat = v.real ? PATIENCE : MPATIENCE;
      if (v.real && !v.warned && v.wait > pat - 13) { v.warned = true; msg('光点 ' + v.letter + ' 在礁区外打转，号笛越来越急。', '#e0a070'); }
      if (v.wait > pat) {
        if (v.real) {
          if (S.fog > .55) { v.state = 'wrecked'; v.src.status = 'wrecked'; v.src.when = S.t; sfxWreck(); S.flash = .6; msg('雾里传来一声闷响。光点 ' + v.letter + ' 灭了。', '#e07a6a'); note('光点 ' + v.letter + ' 没等到灯，自己闯礁区，触礁了。后来才知道是「' + v.src.name + '」。'); }
          else { v.state = 'lost'; v.src.status = 'lost'; v.src.when = S.t; msg('光点 ' + v.letter + ' 等不到灯，掉头没入雾里。', '#d0a080'); note('光点 ' + v.letter + ' 没等到灯，掉头走了。天亮才知道是「' + v.src.name + '」，在外海漂了一夜。'); }
        } else {
          v.state = 'leave'; msg('光点 ' + v.letter + ' 慢慢退回雾里。', '#9aa6ad'); note('光点 ' + v.letter + ' 没等到灯，退回雾里。');
          if (S.t < 500 && S.mimicCount < 10 && rng() < .6) S.returns.push({ t: S.t + rand(45, 80) });
        }
      }
    } else if (v.state === 'guided') {
      v.d -= dm * WAITD / GUIDE_T;
      if (v.d <= 0) {
        v.d = 0;
        if (v.real) { v.state = 'docked'; v.src.status = 'docked'; v.src.when = S.t; sfxBell(); msg('「' + v.src.name + '」平安进港。码头上的钟响了。', '#e8c98a'); note('光点 ' + v.letter + ' 进港，是「' + v.src.name + '」。'); }
        else {
          v.state = 'landed'; S.landed++; S.coal = Math.max(0, S.coal - 18); S.wake = Math.min(100, S.wake + 12); sfxKnock(); S.flash = 1;
          S.figures.push({ x: 222 + S.figures.length * 34 + rand(-6, 6), h: rand(56, 70), ph: rng() * 6 });
          var lines = ['引进来的不是船。它爬上了码头，没有声音。', '码头上站着一个湿淋淋的影子，朝灯塔这边望。', '煤仓那边传来拖拽声。少了一大块煤。'];
          msg(lines[Math.min(2, S.landed - 1)], '#e07a6a'); msg('楼下有人敲门。三下。', '#e07a6a');
          note('光点 ' + v.letter + ' 被引上岸——那不是船。码头上多了一串湿脚印，煤仓少了煤。');
        }
        if (S.sel === v) S.sel = null;
      }
    } else if (v.state === 'leave') { v.d += dm * .02; v.alpha -= dt * .25; if (v.alpha <= 0) { v.state = 'gone'; if (S.sel === v) S.sel = null; } }
    // 引航进度
    if (v.state === 'approach' || v.state === 'wait') {
      if (hits[v.id] && v.d < .78) { v.prog += dm * (v.real ? 1 : 1.35); if (v !== S.sel && !v.sweptWarn && v.prog > 1) { v.sweptWarn = true; msg('灯光也扫到了光点 ' + v.letter + '，它跟着灯靠过来了。', '#e0a070'); } }
      else v.prog = Math.max(0, v.prog - dm * .35);
      if (v.prog >= GUIDE_NEED) {
        v.state = 'guided'; v.prog = GUIDE_NEED;
        if (S.sel === v) { S.lamp = false; }
        msg('光点 ' + v.letter + ' 对准了航道，正驶进港口。灯可以熄了。', '#e8c98a');
      }
      // 自发鸣笛
      if (S.t >= v.nextCall && v.d < .85 && !v.spec.echo) {
        v.nextCall = S.t + (v.state === 'wait' ? rand(7, 11) * (v.wait > 25 ? .6 : 1) : rand(12, 18)) * (v.real ? 1 : 1.4);
        hear(v, v.spec.horn);
      }
    }
  });
  if (S.sel && S.sel.state === 'gone') S.sel = null;
  S.vis = S.vis.filter(function (v) { return v.state !== 'gone' || v === S.sel; });
  S.pending = S.pending.filter(function (p) { if (S.rt >= p.at) { if (p.v.state === 'approach' || p.v.state === 'wait') hear(p.v, p.pat); return false; } return true; });
  if (S.coal < 30 && !S.hints.coal) hint('coal', '煤不多了。只给认准的船开灯。');
  if (S.wake < 45 && !S.hints.wake) hint('wake', '眼皮发沉，看东西开始发虚。右上角还有热茶。');
  if (S.bot) bot();
  // 结局
  if (S.landed >= 3) return endGame('fallen');
  if (S.wake <= 0) { S.wake = 0; return endGame('sleep'); }
  if (S.t >= 600) { S.t = 600; return endGame('dawn'); }
}
function endGame(kind) {
  var saved = 0, lostN = 0, wreck = 0;
  S.log.forEach(function (s) { if (s.status === 'docked') saved++; if (s.status === 'lost') lostN++; if (s.status === 'wrecked') wreck++; });
  S.vis.forEach(function (v) { if (v.real && v.state === 'guided') saved++; });
  var outside = S.log.filter(function (s) { return s.status === 'pending'; }).length;
  var e;
  if (kind === 'fallen') e = 'fallen';
  else if (kind === 'sleep') e = 'sleep';
  else if (saved === 0) e = 'dark';
  else if (S.landed > 0) e = 'visitor';
  else if (lostN + wreck === 0) e = 'keeper';
  else e = 'loss';
  if (kind === 'sleep') { S.vis.forEach(function (v) { if (v.real && (v.state === 'approach' || v.state === 'wait')) { v.src.status = 'lost'; } }); note('你趴在桌上睡着了。雾笛一夜没再响。'); }
  if (kind === 'fallen') note('第三下敲门之后，门开了。');
  if (kind === 'dawn') note('天亮了。雾从海面上退下去。');
  S.ending = { e: e, saved: saved, lost: lostN, wreck: wreck, landed: S.landed, outside: outside, coal: Math.round(S.coal), t: S.t };
  S.scr = 'ending'; S.endT = 0; S.lamp = false; S.scope = false; S.book = false;
  if (window.__fhEnd) window.__fhEnd(S.ending);
}
var ENDINGS = {
  keeper: ['守夜人', '雾在六点前散了。今夜该到的船都进了港，码头上只有你一个人的脚印。\n交班的人问你昨晚怎么样，你说：「没什么事。」'],
  loss: ['雾中有失', '天亮后港务局来了电话。有的船没能回来。\n你把那几行字在日志里描了又描。雾笛还挂在那里，今晚还要响。'],
  visitor: ['岛上的访客', '天亮了，船大多到了。可码头上那串湿脚印一直通到灯塔门口，\n门外站着的东西，没有走。它在等下一个起雾的夜晚。'],
  fallen: ['灯塔失守', '你引进来的东西太多了。敲门声停下的时候，楼梯上响起了脚步。\n第二天，补给船看见灯塔亮着灯，却没有人回应雾笛。'],
  sleep: ['长眠', '你只是想闭一下眼睛。\n醒来时天已大亮，雾笛一夜没再响。海面上很安静，安静得不对劲。'],
  dark: ['无灯之夜', '整整一夜，你没有把灯照向任何一条船。\n没有东西爬上岸，也没有船回来。也许这就是最安全的做法。也许不是。']
};

/* ---------------- 测试用自动守夜 ---------------- */
var botT = 0;
function bot() {
  if (S.rt < botT) return; botT = S.rt + .15;
  if (S.wake < 38 && S.tea > 0) drinkTea();
  var judge = function (v) {
    if (S.bot === 'bad') return true; if (S.bot !== 'fair') return v.real;
    if (v.state === 'phantom') return false;
    if (v.d < .7 && v.spec.mirror) return false;
    if (!v.heard || v.heard.pat.indexOf('?') >= 0) return false;
    var clear = scopeBlur(v) < 6;
    if (!clear) return false;
    return S.log.some(function (s) { return s.status === 'pending' && (!s.telegram || S.telegramDone) && s.masts === v.spec.masts && s.funnels === v.spec.funnels && s.horn === v.heard.pat; });
  };
  if (S.bot === 'fair' && S.rt > S.hornCD && S.vis.some(function (v) { return (v.state === 'approach' || v.state === 'wait') && v.d < .8 && (!v.heard || v.heard.pat.indexOf('?') >= 0 || S.t - v.heard.t > 15); })) doHorn();
  var cand = S.vis.filter(function (v) { return (v.state === 'approach' || v.state === 'wait') && v.d < .76 && judge(v); });
  cand.sort(function (a, b) { return a.d - b.d; });
  if (cand.length) {
    var v = cand[0];
    if (S.sel !== v) { S.sel = v; }
    if (!S.lamp && S.coal > 0) toggleLamp();
    if (S.bot !== 'fair' && S.rt > S.hornCD && rng() < .3) doHorn();
  } else if (S.lamp) toggleLamp();
}

/* ---------------- 预渲染 ---------------- */
function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
var BG = mk(W, H), FOG = mk(1024, 256), SHIP = mk(420, 240), TINY = mk(420, 240);
(function () {
  var g = BG.getContext('2d');
  var sky = g.createLinearGradient(0, 0, 0, 340); sky.addColorStop(0, '#04060b'); sky.addColorStop(.6, '#0a1420'); sky.addColorStop(1, '#152430');
  g.fillStyle = sky; g.fillRect(0, 0, W, 340);
  var mg = g.createRadialGradient(780, 110, 4, 780, 110, 260); mg.addColorStop(0, 'rgba(190,205,215,.35)'); mg.addColorStop(.08, 'rgba(150,170,185,.18)'); mg.addColorStop(1, 'rgba(60,80,100,0)');
  g.fillStyle = mg; g.fillRect(0, 0, W, 340);
  g.fillStyle = 'rgba(215,225,230,.55)'; g.beginPath(); g.arc(780, 110, 13, 0, 7); g.fill();
  for (var i = 0; i < 140; i++) { g.fillStyle = 'rgba(200,215,230,' + (Math.random() * .35 + .05) + ')'; g.fillRect(Math.random() * W, Math.random() * 250, 1.3, 1.3); }
  g.fillStyle = '#0c151c'; g.beginPath(); g.moveTo(0, 332); g.bezierCurveTo(60, 316, 120, 320, 170, 326); g.bezierCurveTo(210, 322, 240, 328, 280, 332); g.lineTo(0, 334); g.fill();
  g.beginPath(); g.moveTo(1010, 332); g.bezierCurveTo(1060, 322, 1120, 318, 1180, 324); g.lineTo(1280, 328); g.lineTo(1280, 334); g.fill();
  var sea = g.createLinearGradient(0, 330, 0, H); sea.addColorStop(0, '#13222b'); sea.addColorStop(.3, '#0b161d'); sea.addColorStop(1, '#04090d');
  g.fillStyle = sea; g.fillRect(0, 330, W, H - 330);
  // 月光海面
  for (var j = 0; j < 220; j++) { var y = 334 + Math.pow(Math.random(), 1.6) * 330, w = 6 + (y - 330) * .14 * Math.random(); var x = 780 + (Math.random() - .5) * (40 + (y - 330) * .9); g.fillStyle = 'rgba(170,190,200,' + (.04 + Math.random() * .09) * (1 - (y - 330) / 420) + ')'; g.fillRect(x, y, w, 1); }
  // 礁石
  g.fillStyle = '#05090c';
  var reefs = [[330, 486, 46, 14], [420, 476, 30, 10], [520, 492, 60, 16], [640, 478, 34, 12], [730, 490, 52, 15], [840, 480, 40, 12], [905, 494, 50, 14], [995, 482, 36, 10], [1090, 490, 50, 14]];
  reefs.forEach(function (r) { g.beginPath(); g.moveTo(r[0] - r[2] / 2, r[1]); for (var k = 0; k <= 6; k++) { var xx = r[0] - r[2] / 2 + r[2] * k / 6; g.lineTo(xx, r[1] - r[3] * (k % 2 ? .6 + Math.random() * .4 : .2 + Math.random() * .3)); } g.lineTo(r[0] + r[2] / 2, r[1]); g.fill(); });
  // 岛与码头
  var isl = g.createLinearGradient(0, 560, 0, H); isl.addColorStop(0, '#0a1015'); isl.addColorStop(1, '#030507');
  g.fillStyle = isl; g.beginPath(); g.moveTo(0, 548); g.bezierCurveTo(50, 540, 90, 560, 130, 586); g.bezierCurveTo(160, 600, 150, 630, 210, 640); g.lineTo(470, 660); g.lineTo(560, 720); g.lineTo(0, 720); g.fill();
  g.fillStyle = '#081016'; g.fillRect(150, 612, 230, 7);
  for (var p = 0; p < 7; p++) g.fillRect(160 + p * 34, 619, 4, 24);
  g.fillStyle = '#0a1218'; g.fillRect(60, 560, 56, 34); g.beginPath(); g.moveTo(54, 562); g.lineTo(88, 540); g.lineTo(122, 562); g.fill();
  g.fillStyle = '#0d151b'; g.fillRect(372, 580, 3, 34);
})();
(function () {
  var g = FOG.getContext('2d');
  function blob(x, y, r, a) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(150,170,180,' + a + ')'); gr.addColorStop(1, 'rgba(150,170,180,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (var i = 0; i < 80; i++) { var x = Math.random() * 1024, y = 128 + (Math.random() - .5) * 70, r = 30 + Math.random() * 85, a = .1 + Math.random() * .08; blob(x, y, r, a); blob(x + 1024, y, r, a); blob(x - 1024, y, r, a); }
})();

/* ---------------- 绘制：船 ---------------- */
var KINDS = {
  fish: { L: 136, hull: [[-72, -18], [66, -14], [58, 0], [-58, 0]], deck: -15, mast: [-24, -24], mh: 72, fun: [6, 6], cab: [[14, -38, 34, 24]] },
  cargo: { L: 246, hull: [[-126, -28], [-96, -24], [96, -24], [122, -26], [112, 0], [-112, 0]], deck: -24, mast: [-86, 26], mh: 86, fun: [68, 90], cab: [[48, -52, 40, 28]] },
  mail: { L: 210, hull: [[-108, -26], [102, -22], [94, 0], [-96, 0]], deck: -23, mast: [-84, 86], mh: 84, fun: [-12, 22], cab: [[-58, -40, 132, 17], [-36, -55, 92, 15]] },
  sail: { L: 166, hull: [[-90, -15], [82, -12], [72, 0], [-74, 0]], deck: -13, mast: [-34, 30], mh: 100, fun: [0, 0], cab: [[34, -22, 22, 9]] },
  tug: { L: 112, hull: [[-60, -21], [56, -16], [50, 0], [-50, 0]], deck: -17, mast: [0, 0], mh: 56, fun: [22, 22], cab: [[-26, -44, 38, 27]] }
};
function spread(a, b, n) { if (n <= 0) return []; if (n === 1) return [(a + b) / 2]; var o = []; for (var i = 0; i < n; i++) o.push(lerp(a, b, i / (n - 1))); return o; }
// 在 g 上以 (0,0) 为水线中点绘制剪影，返回灯的位置
function drawShip(g, sp, t, breath) {
  var K = KINDS[sp.kind] || KINDS.fish;
  g.fillStyle = '#05080b'; g.strokeStyle = '#05080b';
  var bw = function (x, y, i) { return breath ? y + Math.sin(t * 2.3 + i * 1.7 + x * .05) * breath * 3 : y; };
  g.beginPath(); K.hull.forEach(function (p, i) { var x = p[0] + (breath ? Math.sin(t * 1.7 + i) * breath * 2 : 0); if (i) g.lineTo(x, bw(x, p[1], i)); else g.moveTo(x, bw(x, p[1], i)); }); g.closePath(); g.fill();
  K.cab.forEach(function (c, i) { g.fillRect(c[0], bw(c[0], c[1], i + 5), c[2], c[3] + 2); });
  var mastX = sp.masts > 0 ? spread(K.mast[0] - (sp.masts > (sp.kind === 'fish' ? 1 : 2) ? 20 : 0), K.mast[1] + (sp.masts > 2 && sp.kind !== 'cargo' ? 20 : 0), sp.masts) : [];
  if (sp.kind === 'fish' && sp.masts === 2) mastX = [-40, 30];
  if (sp.kind === 'tug' && sp.masts > 0) mastX = spread(-10, 10, sp.masts);
  if (sp.kind === 'mail' && sp.masts === 1) mastX = [-84];
  var top = null;
  mastX.forEach(function (x, i) {
    var h = K.mh * (i === 0 ? 1 : .92) + (breath ? Math.sin(t * 3 + i) * breath * 4 : 0);
    g.lineWidth = 3.2; g.beginPath(); g.moveTo(x, K.deck); g.lineTo(x + 4, K.deck - h); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(x - 12, K.deck - h * .72); g.lineTo(x + 15, K.deck - h * .72); g.stroke();
    if (sp.kind === 'sail') { g.globalAlpha = .82; g.beginPath(); g.moveTo(x + 2, K.deck - h * .95); g.lineTo(x + 2, K.deck - 8); g.lineTo(x + 44, K.deck - 10); g.lineTo(x + 30, K.deck - h * .7); g.closePath(); g.fill(); g.globalAlpha = 1; }
    if (sp.kind === 'cargo') { g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, K.deck - h * .4); g.lineTo(x + 30, K.deck - 4); g.stroke(); }
    if (!top) top = [x + 4, K.deck - h - 3];
  });
  var fx = spread(K.fun[0], K.fun[1], sp.funnels);
  if (sp.kind === 'fish' && sp.funnels) fx = spread(-6, 6, sp.funnels);
  if (sp.kind === 'sail' && sp.funnels) fx = spread(-6, 6, sp.funnels);
  fx.forEach(function (x, i) {
    var fh = sp.kind === 'tug' ? 40 : 34, fw = sp.kind === 'tug' ? 17 : 14, base = (sp.kind === 'mail' ? K.cab[1][1] : sp.kind === 'cargo' ? K.deck - 8 : K.deck);
    g.beginPath(); g.moveTo(x, base); g.lineTo(x + 3, base - fh); g.lineTo(x + fw + 5, base - fh); g.lineTo(x + fw, base); g.fill();
    g.globalAlpha = .25; for (var k = 0; k < 5; k++) { g.beginPath(); g.arc(x + fw / 2 + 12 + k * 13 + Math.sin(t + k) * 2, base - fh - 6 - k * 3, 6 + k * 2.4, 0, 7); g.fill(); } g.globalAlpha = 1;
  });
  if (!top) { var c = K.cab[K.cab.length - 1]; top = [c[0] + c[2] / 2, c[1] - 6]; }
  var L = K.L / 2;
  var green = [-L + 22, K.deck - 4], red = [L - 22, K.deck - 4];
  return { white: top, green: sp.mirror ? red : green, red: sp.mirror ? green : red };
}
function glow(g, x, y, r, col, a) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(.25, col.replace('A', a * .45)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
var COL = { white: 'rgba(255,240,210,A)', red: 'rgba(255,70,55,A)', green: 'rgba(70,240,150,A)', warm: 'rgba(255,200,120,A)' };

function scopeBlur(v) { return 1 + S.fog * 4 * v.d + clamp(100 - S.wake, 0, 100) / 100 * 3.5 + v.d * 4; }
function breathOf(v) { return (!v.real && v.d < .52) ? (.52 - v.d) / .14 : 0; }

/* ---------------- 绘制：场景 ---------------- */
function drawScene() {
  ctx.drawImage(BG, 0, 0);
  // 海面波光
  ctx.fillStyle = 'rgba(160,185,195,.05)';
  for (var i = 0; i < 40; i++) { var y = 340 + ((i * 37 + S.rt * 6) % 300); var x = (i * 173 + Math.sin(S.rt * .3 + i) * 30) % 1280; ctx.fillRect(x, y, 10 + (y - 330) * .12, 1); }
  // 礁区浪花
  for (var r = 0; r < 18; r++) { var a = .1 + .2 * Math.max(0, Math.sin(S.rt * 1.4 + r * 2.1)); ctx.fillStyle = 'rgba(200,215,220,' + a + ')'; ctx.fillRect(320 + r * 46 + Math.sin(r) * 10, 488 + (r % 3) * 4, 16 + (r % 4) * 6, 1.6); }
  // 雾层（远）
  fogLayer(300, .55, 10, 1.0);
  // 光束
  if (S.beamOn > 0) drawBeam();
  // 来客
  S.vis.forEach(drawVisitorScene);
  // 码头灯
  glow(ctx, 374, 578, 18, COL.warm, .5);
  // 岸上的影子
  S.figures.forEach(function (f) {
    var x = f.x, y = 612, sway = Math.sin(S.rt * .7 + f.ph) * 1.5;
    ctx.fillStyle = '#020304'; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x - 5 + sway, y - f.h * .8); ctx.arc(x + sway, y - f.h * .86, 6.5, Math.PI, 0); ctx.lineTo(x + 6, y); ctx.fill();
    ctx.fillStyle = 'rgba(200,220,215,.55)'; ctx.fillRect(x - 3 + sway, y - f.h * .88, 1.6, 1.4); ctx.fillRect(x + 1.6 + sway, y - f.h * .88, 1.6, 1.4);
  });
  // 雾层（近）
  fogLayer(380, .7, 22, 1.25); fogLayer(470, .6, 34, 1.5);
  if (S.beamOn > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,210,140,' + (.035 * S.beamOn) + ')'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  // 灯室栏杆与窗框
  ctx.fillStyle = '#020406';
  ctx.fillRect(0, 668, 930, 7); ctx.fillRect(0, 700, 930, 5);
  for (var p = 0; p < 11; p++) ctx.fillRect(14 + p * 88, 662, 6, 58);
  ctx.fillRect(0, 0, 12, H); ctx.fillRect(0, 0, 930, 6);
  var vg = ctx.createRadialGradient(470, 380, 260, 470, 380, 780); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (.55 + (100 - S.wake) / 250) + ')');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function fogLayer(y, spd, sc, h) {
  var a = clamp(S.fog * 1.25, 0, 1.1);
  var off = (S.rt * spd * sc) % 1024;
  ctx.globalAlpha = a;
  for (var x = -off; x < W; x += 1024) ctx.drawImage(FOG, x, y - 128 * h, 1024, 256 * h);
  ctx.globalAlpha = 1;
}
function drawBeam() {
  var len = 1100, a = S.beamA, wd = .05;
  var x1 = BEAM_O.x + Math.cos(a - wd) * len, y1 = BEAM_O.y + Math.sin(a - wd) * len, x2 = BEAM_O.x + Math.cos(a + wd) * len, y2 = BEAM_O.y + Math.sin(a + wd) * len;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  var gr = ctx.createLinearGradient(BEAM_O.x, BEAM_O.y, BEAM_O.x + Math.cos(a) * 700, BEAM_O.y + Math.sin(a) * 700);
  gr.addColorStop(0, 'rgba(255,215,150,' + (.42 * S.beamOn) + ')'); gr.addColorStop(.6, 'rgba(255,205,140,' + (.16 * S.beamOn) + ')'); gr.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(BEAM_O.x - 20, BEAM_O.y); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(BEAM_O.x + 20, BEAM_O.y); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function shipImage(v, blur, t) {
  var g = SHIP.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 420, 240);
  g.translate(210, 170); var L = drawShip(g, v.spec, t, breathOf(v));
  var f = 1 + blur * .55, tw = Math.max(8, Math.round(420 / f)), th = Math.max(5, Math.round(240 / f));
  var tg = TINY.getContext('2d'); tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, 420, 240); tg.imageSmoothingEnabled = true;
  tg.drawImage(SHIP, 0, 0, 420, 240, 0, 0, tw, th);
  return { tw: tw, th: th, lights: L };
}
function drawVisitorScene(v) {
  if (v.state === 'gone' || v.state === 'docked' || v.state === 'wrecked' || v.state === 'landed' || v.state === 'lost') return;
  var p = vpos(v), near = clamp(1 - v.d, 0, 1), a = clamp(v.alpha, 0, 1);
  if (v.state === 'phantom') a *= .5 + .5 * Math.sin(S.rt * 5 + v.ph) * Math.sin(S.rt * 1.3);
  // 远处剪影
  if (v.d < .7 && v.state !== 'phantom') {
    var im = shipImage(v, 2 + S.fog * 4, S.rt), s = lerp(.12, .42, clamp((.7 - v.d) / .7, 0, 1));
    ctx.globalAlpha = a * (.75 - S.fog * .35);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(TINY, 0, 0, im.tw, im.th, p.x - 210 * s, p.y - 170 * s, 420 * s, 240 * s);
    ctx.globalAlpha = 1;
  }
  var sepX = 2 + near * 16, lit = (S.lamp && S.sel === v) ? 1 : 0;
  var fogDim = 1 - S.fog * .45 * v.d;
  var gr = 7 + near * 16;
  var wy = p.y - 8 - near * 22;
  var mir = v.spec.mirror;
  ctx.globalCompositeOperation = 'lighter';
  if (v.state === 'phantom') { glow(ctx, p.x, p.y - 6, gr * 1.4, COL.white, .7 * a); }
  else {
    glow(ctx, p.x, wy, gr * 1.2, COL.white, .85 * a * fogDim);
    glow(ctx, p.x + (mir ? -sepX : sepX), p.y - 2, gr, COL.red, .8 * a * fogDim);
    glow(ctx, p.x + (mir ? sepX : -sepX), p.y - 2, gr, COL.green, .8 * a * fogDim);
    // 倒影
    ctx.fillStyle = 'rgba(255,230,190,' + (.12 * a * fogDim) + ')'; ctx.fillRect(p.x - 1, p.y + 4, 2, 6 + near * 30);
  }
  ctx.globalCompositeOperation = 'source-over';
  // 回应波纹
  if (v.ring > 0) { ctx.strokeStyle = 'rgba(200,225,235,' + (v.ring * .7) + ')'; ctx.lineWidth = 1.5; for (var k = 0; k < 2; k++) { var rr = (1 - v.ring) * 70 + k * 18; ctx.beginPath(); ctx.ellipse(p.x, p.y - 6, rr, rr * .45, 0, 0, 7); ctx.stroke(); } }
  // 标签
  var sel = S.sel === v;
  ctx.font = F(sel ? 22 : 18, sel ? 'bold' : 'normal'); ctx.textAlign = 'center';
  ctx.fillStyle = sel ? '#f2dca6' : 'rgba(200,215,220,.7)';
  ctx.fillText(v.letter, p.x, wy - 18 - near * 6);
  if (sel) {
    ctx.strokeStyle = 'rgba(242,220,166,.8)'; ctx.lineWidth = 1.5; var bx = 20 + near * 22;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var cx = p.x + c[0] * bx, cy = p.y - 6 + c[1] * bx * .7; ctx.beginPath(); ctx.moveTo(cx, cy - c[1] * 8); ctx.lineTo(cx, cy); ctx.lineTo(cx - c[0] * 8, cy); ctx.stroke(); });
  }
  // 引航进度
  if (v.prog > 0.05 && v.state !== 'guided') {
    var pw = 54; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(p.x - pw / 2, p.y + 16, pw, 5);
    ctx.fillStyle = '#f2c87a'; ctx.fillRect(p.x - pw / 2, p.y + 16, pw * v.prog / GUIDE_NEED, 5);
  }
}

/* ---------------- 绘制：望远镜 ---------------- */
function drawScope(cx, cy, r, v, big) {
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  var lit = v && S.lamp && S.sel === v && S.beamOn > .5;
  var bg = ctx.createRadialGradient(cx, cy - r * .2, 0, cx, cy, r * 1.1);
  bg.addColorStop(0, lit ? '#5a5240' : '#33434c'); bg.addColorStop(1, lit ? '#1d1a14' : '#0c1419');
  ctx.fillStyle = bg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  var hy = cy + r * .2;
  ctx.fillStyle = 'rgba(8,14,18,.85)'; ctx.fillRect(cx - r, hy, r * 2, r);
  for (var i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(160,180,190,.08)'; ctx.fillRect(cx - r + ((i * 97 + S.rt * 20) % (r * 2)), hy + 6 + i * r * .07, 30 + i * 6, 1.2); }
  var info = '';
  if (v && v.state !== 'phantom' && v.state !== 'gone') {
    var blur = scopeBlur(v) * (big ? 1 : 1.15), im = shipImage(v, blur, S.rt);
    var sz = (big ? 1.55 : .78) * lerp(.62, 1.15, 1 - v.d) * r / 200;
    var bob = Math.sin(S.rt * 1.1 + v.ph) * 3 * sz, roll = Math.sin(S.rt * .8 + v.ph) * .02;
    ctx.save(); ctx.translate(cx, hy + 6 * sz + bob); ctx.rotate(roll);
    ctx.globalAlpha = clamp(1.05 - S.fog * .45 * v.d - (100 - S.wake) / 400, .25, 1);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(TINY, 0, 0, im.tw, im.th, -210 * sz, -170 * sz, 420 * sz, 240 * sz);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    var la = clamp(1.1 - S.fog * .4 * v.d, .4, 1), lr = (big ? 26 : 14) * (1 + blur * .06);
    var L = im.lights;
    glow(ctx, L.white[0] * sz, L.white[1] * sz, lr, COL.white, la);
    glow(ctx, L.red[0] * sz, L.red[1] * sz, lr, COL.red, la);
    glow(ctx, L.green[0] * sz, L.green[1] * sz, lr, COL.green, la);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // 船身反光
    ctx.fillStyle = 'rgba(255,230,190,.06)'; ctx.fillRect(cx - 40 * sz, hy + 10 * sz, 80 * sz, 3);
  } else if (v && v.state === 'phantom') { info = '……雾。什么也没有。'; }
  // 雾
  var fa = clamp(S.fog * (v ? .35 + v.d * .6 : .8), 0, .95);
  ctx.globalAlpha = fa; var off = (S.rt * 14) % 1024;
  ctx.drawImage(FOG, -off + cx - r, cy - r * 1.3, 1024, r * 2.6); ctx.drawImage(FOG, -off + cx - r + 1024, cy - r * 1.3, 1024, r * 2.6);
  ctx.globalAlpha = fa * .6; ctx.drawImage(FOG, (off * 1.6) % 1024 - 1024 + cx - r, cy - r, 1024, r * 2);
  ctx.globalAlpha = 1;
  // 颗粒
  for (var k = 0; k < (big ? 260 : 90); k++) { ctx.fillStyle = 'rgba(200,210,215,' + Math.random() * .07 + ')'; ctx.fillRect(cx - r + Math.random() * r * 2, cy - r + Math.random() * r * 2, 1.5, 1.5); }
  var vg = ctx.createRadialGradient(cx, cy, r * .55, cx, cy, r); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.85)'); ctx.fillStyle = vg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // 刻度
  ctx.strokeStyle = 'rgba(220,200,150,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx - r * .12, cy); ctx.moveTo(cx + r * .12, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy - r * .12); ctx.moveTo(cx, cy + r * .12); ctx.lineTo(cx, cy + r); ctx.stroke();
  for (var tk = -5; tk <= 5; tk++) { if (!tk) continue; ctx.beginPath(); ctx.moveTo(cx + tk * r * .16, cy - 5); ctx.lineTo(cx + tk * r * .16, cy + 5); ctx.stroke(); }
  if (info) { ctx.font = F(big ? 28 : 18); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(200,210,215,.6)'; ctx.fillText(info, cx, cy + r * .5); }
  ctx.restore();
  ctx.strokeStyle = '#7d6c4c'; ctx.lineWidth = big ? 10 : 5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#2c241a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + (big ? 6 : 3.5), 0, 7); ctx.stroke();
}

/* ---------------- UI ---------------- */
var BTNS = [];
function btn(x, y, w, h, label, fn, opt) {
  opt = opt || {};
  var dis = opt.disabled, act = opt.active;
  ctx.fillStyle = act ? 'rgba(120,90,40,.85)' : 'rgba(14,20,24,.82)'; rr(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = act ? '#f2c87a' : dis ? 'rgba(120,130,135,.35)' : 'rgba(200,180,130,.6)'; ctx.lineWidth = 1.5; rr(x, y, w, h, 6); ctx.stroke();
  ctx.fillStyle = dis ? 'rgba(160,170,175,.45)' : act ? '#fff1d0' : '#e6dcc4'; ctx.font = F(opt.size || 24, 'bold'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + (opt.sub ? -9 : 1));
  if (opt.sub) { ctx.font = F(15); ctx.fillStyle = 'rgba(200,200,190,.6)'; ctx.fillText(opt.sub, x + w / 2, y + h / 2 + 15); }
  ctx.textBaseline = 'alphabetic';
  if (!dis) BTNS.push({ x: x, y: y, w: w, h: h, fn: fn });
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function bar(x, y, w, label, val, max, col, low) {
  ctx.font = F(18); ctx.textAlign = 'left'; ctx.fillStyle = '#b9c3c7'; ctx.fillText(label, x, y + 15);
  var bx = x + 44, bw = w - 44; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx, y + 3, bw, 14);
  ctx.strokeStyle = 'rgba(200,190,160,.35)'; ctx.lineWidth = 1; ctx.strokeRect(bx, y + 3, bw, 14);
  var f = clamp(val / max, 0, 1); ctx.fillStyle = f < low ? (Math.sin(S.rt * 6) > 0 ? '#d0553f' : '#8a3a2c') : col; ctx.fillRect(bx + 1, y + 4, (bw - 2) * f, 12);
}
function patText(p) { return p.split('').map(function (c) { return c === '-' ? '—' : c === '.' ? '·' : '?'; }).join(' '); }
function statusText(v) {
  if (v.state === 'phantom') return '时隐时现';
  if (v.state === 'approach') return v.d > .78 ? '远处，正在靠近（灯照不到）' : '正在靠近';
  if (v.state === 'wait') { var left = (v.real ? PATIENCE : MPATIENCE) - v.wait; return '礁区外等候 · 已等 ' + Math.floor(v.wait) + ' 分钟'; }
  if (v.state === 'guided') return '已对准航道，正驶入港口';
  if (v.state === 'leave') return '正在退回雾里';
  return '';
}
function drawHUD() {
  BTNS = [];
  // 顶栏
  ctx.fillStyle = 'rgba(4,7,10,.72)'; ctx.fillRect(0, 0, W, 66);
  ctx.strokeStyle = 'rgba(200,180,130,.25)'; ctx.beginPath(); ctx.moveTo(0, 66.5); ctx.lineTo(W, 66.5); ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = F(38, 'bold'); ctx.fillStyle = '#efe3c6'; ctx.fillText(clock(S.t), 24, 46);
  ctx.font = F(17); ctx.fillStyle = '#8fa0a8';
  ctx.fillText('雾 ' + (S.fog > .72 ? '极浓' : S.fog > .55 ? '浓' : S.fog > .4 ? '中' : '薄'), 140, 30);
  ctx.fillText('距天亮 ' + Math.max(0, Math.ceil((600 - S.t) / 60)) + ' 小时', 140, 54);
  bar(270, 10, 250, '煤', S.coal, 125, '#c99a52', .2);
  bar(270, 36, 250, '清醒', S.wake, 100, '#7fa8b8', .3);
  ctx.font = F(15); ctx.fillStyle = 'rgba(190,190,180,.6)'; ctx.fillText(S.lamp ? '灯在烧煤' : '灯熄着', 540, 24);
  if (S.landed) { ctx.fillStyle = '#d98a6a'; ctx.fillText('岸上的东西 ×' + S.landed, 540, 50); }
  btn(800, 10, 120, 46, '热茶 ×' + S.tea, drinkTea, { size: 20, disabled: S.tea <= 0 });
  btn(934, 10, 150, 46, '航行日志', function () { S.book = true; S.scope = false; }, { size: 20 });
  btn(1098, 10, 160, 46, muted ? '声音：关' : '声音：开', function () { setMute(!muted); }, { size: 20 });
  // 右侧面板
  var px = 932, py = 80, pw = 336, ph = 536;
  ctx.fillStyle = 'rgba(6,10,13,.8)'; rr(px, py, pw, ph, 8); ctx.fill(); ctx.strokeStyle = 'rgba(200,180,130,.3)'; rr(px, py, pw, ph, 8); ctx.stroke();
  var v = S.sel && S.sel.state !== 'gone' ? S.sel : null;
  ctx.textAlign = 'left';
  if (!v) {
    drawScope(px + pw / 2, py + 170, 130, null, false);
    ctx.font = F(22); ctx.fillStyle = '#d8cfb8'; ctx.textAlign = 'center';
    ctx.fillText('点海上的光点', px + pw / 2, py + 350); ctx.fillText('选中一个来客', px + pw / 2, py + 382);
    ctx.font = F(16); ctx.fillStyle = 'rgba(180,190,195,.6)'; ctx.fillText('看轮廓 · 听号笛 · 翻日志', px + pw / 2, py + 420);
  } else {
    ctx.font = F(26, 'bold'); ctx.fillStyle = '#f2dca6'; ctx.fillText('光点 ' + v.letter, px + 18, py + 36);
    ctx.font = F(17); ctx.fillStyle = '#9fb0b8'; ctx.textAlign = 'right'; ctx.fillText(bearingName(v.bearing) + ' · ' + (v.d * 6 + .3).toFixed(1) + ' 海里', px + pw - 18, py + 34);
    ctx.textAlign = 'left'; ctx.fillStyle = '#c6cfd2'; ctx.fillText(statusText(v), px + 18, py + 62);
    drawScope(px + pw / 2, py + 196, 120, v, false);
    BTNS.push({ x: px + pw / 2 - 120, y: py + 76, w: 240, h: 240, fn: function () { S.scope = true; } });
    ctx.font = F(14); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(200,190,160,.55)'; ctx.fillText('点镜子放大', px + pw / 2, py + 334);
    ctx.textAlign = 'left'; ctx.font = F(18); ctx.fillStyle = '#9fb0b8'; ctx.fillText('听到的号笛', px + 18, py + 370);
    ctx.font = F(32, 'bold'); ctx.fillStyle = v.heard ? '#e9edf0' : 'rgba(160,170,175,.4)';
    ctx.fillText(v.heard ? patText(v.heard.pat) : '（还没听到）', px + 18, py + 410);
    if (v.heard) { ctx.font = F(15); ctx.fillStyle = 'rgba(160,175,180,.7)'; ctx.textAlign = 'right'; ctx.fillText(clock(v.heard.t), px + pw - 18, py + 368); ctx.textAlign = 'left'; }
    ctx.font = F(18); ctx.fillStyle = '#9fb0b8'; ctx.fillText('引航', px + 18, py + 452);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(px + 70, py + 440, pw - 90, 14);
    ctx.fillStyle = '#f2c87a'; ctx.fillRect(px + 71, py + 441, (pw - 92) * clamp(v.prog / GUIDE_NEED, 0, 1), 12);
    ctx.font = F(15); ctx.fillStyle = 'rgba(180,185,185,.65)';
    var tip = v.state === 'guided' ? '无法回头了。' : S.lamp ? '灯正照着它……' : v.d > .78 ? '太远了，灯照不到' : '开灯照住它，引它进港';
    ctx.fillText(tip, px + 18, py + 484);
    if (v.state === 'wait') { var left = Math.max(0, Math.ceil((v.real ? PATIENCE : MPATIENCE) - v.wait)); if (left < 15 && v.real) { ctx.fillStyle = '#e0a070'; ctx.fillText('它快等不下去了', px + 18, py + 512); } }
  }
  // 底部按钮
  var can = v && v.state !== 'guided';
  btn(932, 630, 104, 76, '望远镜', function () { if (S.sel) S.scope = true; }, { size: 22, disabled: !v, sub: 'T' });
  btn(1048, 630, 104, 76, '鸣笛', doHorn, { size: 22, disabled: S.rt < S.hornCD, sub: S.rt < S.hornCD ? '…' : 'H' });
  btn(1164, 630, 104, 76, S.lamp ? '熄灯' : '引航灯', toggleLamp, { size: 22, active: S.lamp, disabled: !S.lamp && (!can || S.coal <= 0), sub: 'L' });
  // 消息
  var y0 = 646, now = S.rt, shown = S.msgs.slice(-4);
  ctx.textAlign = 'left'; ctx.font = F(19);
  for (var i = shown.length - 1, k = 0; i >= 0; i--, k++) {
    var m = shown[i], age = now - m.rt, a = clamp(1.4 - age / 22, 0, 1) * (k === 0 ? 1 : .75);
    if (a <= 0) continue;
    var yy = y0 - k * 28; ctx.fillStyle = 'rgba(0,0,0,' + a * .5 + ')'; ctx.fillRect(18, yy - 21, ctx.measureText(m.text).width + 20, 28);
    ctx.globalAlpha = a; ctx.fillStyle = m.col; ctx.fillText(m.text, 28, yy); ctx.globalAlpha = 1;
  }
}
function drawBigScope() {
  ctx.fillStyle = 'rgba(0,0,0,.84)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#020304'; ctx.fillRect(0, 0, W, 72);
  var v = S.sel;
  drawScope(560, 372, 300, v, true);
  ctx.textAlign = 'left'; ctx.font = F(30, 'bold'); ctx.fillStyle = '#f2dca6';
  ctx.fillText(v ? '光点 ' + v.letter : '', 70, 110); ctx.font = F(22); ctx.fillStyle = '#efe3c6'; ctx.fillText(clock(S.t), 70, 64);
  if (v) {
    ctx.font = F(20); ctx.fillStyle = '#a8b6bc';
    ctx.fillText(bearingName(v.bearing) + ' · ' + (v.d * 6 + .3).toFixed(1) + ' 海里', 70, 146);
    ctx.fillText(statusText(v), 70, 178);
    if (v.heard) { ctx.fillText('号笛  ' + patText(v.heard.pat), 70, 214); }
    var b = scopeBlur(v);
    ctx.font = F(17); ctx.fillStyle = 'rgba(200,190,160,.6)';
    ctx.fillText(b > 7.5 ? '太远、雾太浓，只看得清灯' : b > 5 ? '轮廓发虚，桅杆勉强能数' : '轮廓清楚', 70, 250);
  }
  ctx.font = F(18); ctx.fillStyle = 'rgba(200,200,190,.55)'; ctx.textAlign = 'center'; ctx.fillText('数桅杆和烟囱，看红绿灯在哪一边。点任意处收起望远镜。', 560, 704);
  BTNS = [];
  btn(940, 560, 150, 64, '鸣笛', doHorn, { disabled: S.rt < S.hornCD });
  btn(1100, 560, 150, 64, '航行日志', function () { S.book = true; S.scope = false; }, { size: 20 });
  btn(940, 636, 310, 64, '收起', function () { S.scope = false; });
  BTNS.push({ x: 0, y: 0, w: W, h: H, fn: function () { S.scope = false; } });
}
function drawBook() {
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
  var x = 70, y = 40, w = 1140, h = 640;
  var pg = ctx.createLinearGradient(x, y, x + w, y + h); pg.addColorStop(0, '#d9ccad'); pg.addColorStop(1, '#bba97f');
  ctx.fillStyle = pg; rr(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = 'rgba(80,60,30,.12)'; for (var i = 0; i < 30; i++) ctx.fillRect(x, y + 86 + i * 20, w, 1);
  ctx.fillStyle = 'rgba(60,40,20,.25)'; ctx.fillRect(x + w * .68, y + 20, 2, h - 40);
  ctx.fillStyle = '#2b2116'; ctx.textAlign = 'left'; ctx.font = F(30, 'bold'); ctx.fillText('航行日志 · 今夜预定进港', x + 36, y + 52);
  ctx.font = F(16); ctx.fillStyle = '#5a4630'; ctx.fillText('现在 ' + clock(S.t), x + 420, y + 52);
  var cols = [36, 160, 240, 330, 400, 476, 610], hd = ['船名', '船型', '预计', '桅杆', '烟囱', '号笛', '状态'];
  ctx.font = F(18, 'bold'); ctx.fillStyle = '#3a2c1c'; hd.forEach(function (t, i) { ctx.fillText(t, x + cols[i], y + 98); });
  var row = 0;
  S.log.forEach(function (s) {
    if (s.telegram && !S.telegramDone) return;
    var yy = y + 136 + row * 44; row++;
    ctx.font = F(21, 'bold'); ctx.fillStyle = s.status === 'pending' ? '#21180f' : 'rgba(50,40,30,.5)';
    ctx.fillText(s.name, x + cols[0], yy);
    ctx.font = F(20); ctx.fillText(s.type, x + cols[1], yy); ctx.fillText(clock(s.eta), x + cols[2], yy);
    ctx.fillText(s.masts ? s.masts + ' 根' : '无', x + cols[3], yy); ctx.fillText(s.funnels ? s.funnels + ' 个' : '无', x + cols[4], yy);
    ctx.font = F(24, 'bold'); ctx.fillText(patText(s.horn), x + cols[5], yy);
    ctx.font = F(18); ctx.fillStyle = s.status === 'docked' ? '#3d5a2a' : s.status === 'pending' ? '#6b5838' : '#8a2a1a';
    ctx.fillText(s.status === 'docked' ? '已进港 ' + clock(s.when) : s.status === 'wrecked' ? '触礁' : s.status === 'lost' ? '未进港' : '未到', x + cols[6], yy);
    if (s.telegram) { ctx.font = F(14); ctx.fillStyle = '#6a4a2a'; ctx.fillText('（电报补记）', x + cols[6] + 90, yy); }
    if (s.status !== 'pending') { ctx.strokeStyle = 'rgba(60,40,20,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 30, yy - 7); ctx.lineTo(x + 140, yy - 7); ctx.stroke(); }
  });
  var nx = x + w * .68 + 26, ny = y + 60;
  ctx.font = F(22, 'bold'); ctx.fillStyle = '#3a2c1c'; ctx.fillText('前任守塔人的手记', nx, ny);
  var notes = [
    '迎面来的船，绿灯在你左手，',
    '红灯在你右手。反了的，不是船。',
    '',
    '数桅杆，数烟囱。它们学得像，',
    '但总有一处学不全。',
    '',
    '每条船的号笛都写在日志上。',
    '它们有时只会学你的雾笛，',
    '你吹一声长，它也回一声长。',
    '',
    '已经进港的船，不会再来第二次。',
    '',
    '离得越近，看得越清。',
    '可真船等不了太久。'
  ];
  ctx.font = F(18); ctx.fillStyle = '#3d2f1f'; notes.forEach(function (t, i) { ctx.fillText(t, nx, ny + 40 + i * 27); });
  ctx.font = F(15); ctx.fillStyle = '#6b5838'; ctx.fillText('— 长  · 短', nx, y + h - 30);
  BTNS = [];
  btn(x + w - 170, y + h - 74, 140, 54, '合上', function () { S.book = false; }, { size: 22 });
  BTNS.push({ x: 0, y: 0, w: W, h: H, fn: function () { S.book = false; } });
}
function wrapText(t, x, y, maxW, lh) {
  var lines = []; t.split('\n').forEach(function (para) { var cur = ''; for (var i = 0; i < para.length; i++) { var nx = cur + para[i]; if (ctx.measureText(nx).width > maxW && cur) { lines.push(cur); cur = para[i]; } else cur = nx; } lines.push(cur); });
  lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lh); }); return lines.length;
}
function drawTitle() {
  ctx.drawImage(BG, 0, 0);
  fogLayer(330, .4, 14, 1.4); fogLayer(450, .5, 24, 1.6);
  // 远处灯塔光束扫过
  var a = -Math.PI / 2 + Math.sin(S.rt * .35) * 1.1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; var ox = 1040, oy = 400;
  var gr = ctx.createLinearGradient(ox, oy, ox + Math.cos(a) * 900, oy + Math.sin(a) * 900); gr.addColorStop(0, 'rgba(255,215,150,.35)'); gr.addColorStop(1, 'rgba(255,215,150,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a - .07) * 1000, oy + Math.sin(a - .07) * 1000); ctx.lineTo(ox + Math.cos(a + .07) * 1000, oy + Math.sin(a + .07) * 1000); ctx.fill();
  glow(ctx, ox, oy, 40, COL.warm, .9); ctx.restore();
  ctx.fillStyle = '#030507'; ctx.beginPath(); ctx.moveTo(1020, 404); ctx.lineTo(1028, 560); ctx.lineTo(1052, 560); ctx.lineTo(1060, 404); ctx.fill(); ctx.fillRect(1016, 392, 48, 14);
  ctx.beginPath(); ctx.moveTo(900, 720); ctx.bezierCurveTo(960, 560, 1100, 540, 1280, 580); ctx.lineTo(1280, 720); ctx.fill();
  glow(ctx, 300, 372, 14, COL.white, .6); glow(ctx, 306, 378, 10, COL.red, .5); glow(ctx, 294, 378, 10, COL.green, .5);
  var vg = ctx.createRadialGradient(560, 360, 200, 560, 360, 800); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left'; ctx.fillStyle = '#efe3c6'; ctx.font = F(112, 'bold'); ctx.fillText('雾笛', 96, 200);
  ctx.font = F(22); ctx.fillStyle = '#9fb0b8'; ctx.fillText('一夜灯塔值守', 102, 244);
  ctx.font = F(21); ctx.fillStyle = '#c9d0d2';
  var y = wrapText('你是孤岛灯塔今夜的守塔人。\n雾里会有光点靠近。有的是要进港的船，\n有的只是学着船的样子。\n\n看清它，听清它，对照日志，\n再决定要不要为它点灯。', 102, 304, 640, 34);
  BTNS = [];
  btn(102, 560, 240, 72, '开始值夜', startGame, { size: 28 });
  ctx.font = F(16); ctx.fillStyle = 'rgba(170,180,185,.6)'; ctx.textAlign = 'left';
  ctx.fillText('建议戴耳机 · 一夜约十分钟 · 横屏游玩', 364, 604);
  ctx.fillText('键盘：T 望远镜  H 鸣笛  L 引航灯  J 日志  Tab 切换光点', 364, 628);
}
function startGame() { audioInit(); newGame(); S.scr = 'play'; msg('20:00 接班。雾正从海上爬过来。', '#c9d3d8'); setTimeout(function () { if (S.scr === 'play' && S.t < 30) hint('first', '翻开右上角的「航行日志」，看看今夜有哪些船要来。'); }, 2500); }
function drawEnding() {
  var E = S.ending, info = ENDINGS[E.e];
  var dawn = E.e !== 'sleep' && E.e !== 'fallen';
  var g = ctx.createLinearGradient(0, 0, 0, H);
  if (dawn) { g.addColorStop(0, '#2a3440'); g.addColorStop(.45, '#7d7a72'); g.addColorStop(.5, '#a59680'); g.addColorStop(1, '#1d2328'); }
  else { g.addColorStop(0, '#050608'); g.addColorStop(1, '#0d1013'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .35; fogLayer(380, .3, 10, 1.6); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left'; ctx.font = F(20); ctx.fillStyle = '#b8b2a2'; ctx.fillText(clock(E.t) + ' · 结局', 70, 92);
  ctx.font = F(68, 'bold'); ctx.fillStyle = '#f1e6cc'; ctx.fillText(info[0], 66, 170);
  ctx.font = F(22); ctx.fillStyle = '#d6d2c6'; wrapText(info[1], 70, 226, 490, 36);
  ctx.font = F(20); ctx.fillStyle = '#c9c2ae';
  var st = ['平安进港 ' + E.saved + ' 条', '触礁 ' + E.wreck + ' 条 · 掉头 ' + E.lost + ' 条', '引上岸的东西 ' + E.landed + ' 个', '剩煤 ' + E.coal];
  st.forEach(function (t, i) { ctx.fillText(t, 70, 420 + i * 32); });
  // 日志页
  var x = 600, y = 50, w = 620, h = 620;
  var pg = ctx.createLinearGradient(x, y, x + w, y + h); pg.addColorStop(0, '#d9ccad'); pg.addColorStop(1, '#b5a378');
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(.012); ctx.translate(-x - w / 2, -y - h / 2);
  ctx.fillStyle = pg; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(80,60,30,.12)'; for (var i = 0; i < 28; i++) ctx.fillRect(x, y + 74 + i * 21, w, 1);
  ctx.fillStyle = '#2b2116'; ctx.font = F(26, 'bold'); ctx.fillText('值夜日志', x + 30, y + 46);
  var ents = S.night.slice(-17);
  ctx.font = F(16);
  var yy = y + 90;
  ents.forEach(function (n) {
    if (yy > y + h - 20) return;
    ctx.fillStyle = '#6b4a2a'; ctx.fillText(clock(n.t), x + 30, yy);
    ctx.fillStyle = '#2b2116'; var k = wrapText(n.text, x + 92, yy, w - 120, 21); yy += k * 21 + 7;
  });
  ctx.restore();
  BTNS = [];
  btn(70, 590, 220, 64, '再值一夜', function () { S.scr = 'title'; }, { size: 24 });
}
function draw() {
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  ctx.textBaseline = 'alphabetic';
  if (S.scr === 'title') return drawTitle();
  if (S.scr === 'end') return drawEnding();
  drawScene();
  if (S.flash > 0) { ctx.fillStyle = 'rgba(120,20,10,' + (S.flash * .25) + ')'; ctx.fillRect(0, 0, W, H); }
  drawHUD();
  if (S.scope && S.sel) drawBigScope();
  if (S.book) drawBook();
  if (S.blink > 0) { ctx.fillStyle = 'rgba(0,0,0,' + clamp(S.blink * 1.6, 0, .97) + ')'; ctx.fillRect(0, 0, W, H); }
  if (S.scr === 'ending') { ctx.fillStyle = 'rgba(0,0,0,' + clamp(S.endT / 2.2, 0, 1) + ')'; ctx.fillRect(0, 0, W, H); }
}

/* ---------------- 输入 ---------------- */
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault(); audioInit();
  var p = toLogical(e);
  for (var i = BTNS.length - 1; i >= 0; i--) {
    var b = BTNS[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      // 面板之外再判断光点
      if (b.w === W && b.h === H) { b.fn(); return; }
      b.fn(); return;
    }
  }
  if (S.scr === 'play' && !S.scope && !S.book) {
    var best = null, bd = 52;
    S.vis.forEach(function (v) { if (!alive(v) && v.state !== 'guided') return; var q = vpos(v); var d = Math.hypot(q.x - p.x, q.y - 8 - p.y); if (d < bd) { bd = d; best = v; } });
    if (best) select(best);
  }
});
addEventListener('keydown', function (e) {
  if (S.scr !== 'play') { if (e.key === 'Enter' && S.scr === 'title') startGame(); return; }
  var k = e.key.toLowerCase();
  if (k === 'h') doHorn();
  else if (k === 'l') toggleLamp();
  else if (k === 't') { if (S.sel) S.scope = !S.scope; }
  else if (k === 'j') { S.book = !S.book; S.scope = false; }
  else if (k === 'escape') { S.book = false; S.scope = false; }
  else if (k === 'tab') { e.preventDefault(); var l = S.vis.filter(function (v) { return alive(v); }); if (l.length) { var i = l.indexOf(S.sel); select(l[(i + 1) % l.length]); } }
});
document.addEventListener('visibilitychange', function () { last = performance.now(); });

var last = performance.now();
function frame(now) {
  var dt = Math.min(.1, (now - last) / 1000); last = now;
  if (!document.hidden) { update(dt); draw(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__fh = { get S() { return S; }, start: startGame, horn: doHorn, lamp: toggleLamp, select: select, tea: drinkTea, update: update, draw: draw, vpos: vpos };
})();
