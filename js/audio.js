/* =========================================================================
   audio.js — เสียงประกอบสังเคราะห์ด้วย Web Audio API (ไม่ต้องมีไฟล์ mp3)
   -------------------------------------------------------------------------
   สร้าง SFX สั้น ๆ แบบ 8-bit น่ารัก + เพลงพื้นหลังลูปเบา ๆ
   เปิด/ปิดได้ผ่าน settings. ถ้าอยากใช้ไฟล์เสียงจริงในอนาคต ให้แทนที่ฟังก์ชัน
   play() ด้วยการโหลดไฟล์จาก assets/sounds/ ได้
   ========================================================================= */
window.App = window.App || {};

App.Audio = (function () {
  'use strict';

  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let musicTimer = null;
  let musicOn = false;
  const settings = () => App.Storage.load().settings;

  /* ---------- เริ่ม AudioContext (ต้องเรียกหลังผู้ใช้แตะจอครั้งแรก) ---------- */
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.14;
    musicGain.connect(masterGain);
  }

  /* ---------- เล่นโน้ตหนึ่งตัว ---------- */
  function tone(freq, dur, type, when, gainVal, target) {
    if (!ctx) return;
    const t0 = when || ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainVal || 0.3, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(target || masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /* ---------- เล่นชุดโน้ต (arpeggio) ---------- */
  function seq(notes, type) {
    if (!ctx) return;
    let t = ctx.currentTime;
    notes.forEach((n) => {
      tone(n.f, n.d, type || 'square', t, n.g);
      t += n.d * 0.8;
    });
  }

  /* ---------- คลังเสียงเอฟเฟกต์ ---------- */
  const SFX = {
    click:   () => tone(660, 0.08, 'square', 0, 0.25),
    pop:     () => { tone(880, 0.09, 'sine', 0, 0.3); tone(1320, 0.07, 'sine', ctx && ctx.currentTime + 0.03, 0.2); },
    type:    () => tone(520 + Math.random() * 120, 0.05, 'triangle', 0, 0.18),
    coin:    () => seq([{ f: 988, d: 0.08, g: 0.3 }, { f: 1319, d: 0.12, g: 0.3 }], 'square'),
    star:    () => seq([{ f: 784, d: 0.1 }, { f: 1047, d: 0.1 }, { f: 1568, d: 0.16 }], 'triangle'),
    correct: () => seq([{ f: 660, d: 0.08 }, { f: 990, d: 0.12 }], 'square'),
    wrong:   () => { tone(200, 0.18, 'sawtooth', 0, 0.25); tone(150, 0.22, 'sawtooth', ctx && ctx.currentTime + 0.05, 0.2); },
    hurt:    () => { tone(300, 0.15, 'square', 0, 0.3); tone(180, 0.25, 'square', ctx && ctx.currentTime + 0.08, 0.25); },
    combo:   () => seq([{ f: 880, d: 0.07 }, { f: 1100, d: 0.07 }, { f: 1320, d: 0.1 }], 'square'),
    win:     () => seq([{ f: 523, d: 0.12 }, { f: 659, d: 0.12 }, { f: 784, d: 0.12 }, { f: 1047, d: 0.28 }], 'square'),
    lose:    () => seq([{ f: 494, d: 0.16 }, { f: 392, d: 0.16 }, { f: 262, d: 0.34 }], 'triangle'),
    unlock:  () => seq([{ f: 784, d: 0.1 }, { f: 988, d: 0.1 }, { f: 1319, d: 0.1 }, { f: 1568, d: 0.22 }], 'square'),
    spin:    () => tone(440, 0.05, 'square', 0, 0.15),
    funny:   () => seq([{ f: 300, d: 0.1 }, { f: 500, d: 0.1 }, { f: 250, d: 0.1 }, { f: 600, d: 0.14 }], 'sawtooth'),
    magic:   () => seq([{ f: 1200, d: 0.06 }, { f: 1500, d: 0.06 }, { f: 1900, d: 0.06 }, { f: 2400, d: 0.12 }], 'sine'),
  };

  /* ---------- เล่น SFX ตามชื่อ ---------- */
  function play(name) {
    if (!settings().sound) return;
    ensure();
    if (!ctx) return;
    const fn = SFX[name];
    if (fn) try { fn(); } catch (e) { /* เงียบไว้ */ }
  }

  /* ---------- เพลงพื้นหลัง (ลูปเมโลดี้เบา ๆ) ---------- */
  const MELODY = [523, 659, 784, 659, 587, 784, 880, 784, 523, 659, 784, 1047, 880, 784, 659, 587];
  let melodyIndex = 0;

  function musicStep() {
    if (!musicOn || !ctx || !settings().music) return;
    const f = MELODY[melodyIndex % MELODY.length];
    tone(f, 0.28, 'triangle', ctx.currentTime, 1.0, musicGain);
    // เบสเบา ๆ ทุก 2 จังหวะ
    if (melodyIndex % 2 === 0) tone(f / 2, 0.4, 'sine', ctx.currentTime, 0.6, musicGain);
    melodyIndex++;
  }

  function startMusic() {
    ensure();
    if (!ctx || musicOn) return;
    if (!settings().music) return;
    musicOn = true;
    musicStep();
    musicTimer = setInterval(musicStep, 300);
  }

  function stopMusic() {
    musicOn = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  /* ---------- อัปเดตเมื่อเปลี่ยนตั้งค่า ---------- */
  function refresh() {
    if (!settings().music) stopMusic();
    else if (!musicOn) startMusic();
  }

  return { play, ensure, startMusic, stopMusic, refresh, get ctx() { return ctx; } };
})();
