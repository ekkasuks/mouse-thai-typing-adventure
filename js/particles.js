/* =========================================================================
   particles.js — ระบบเอฟเฟกต์ Canvas เต็มจอ
   -------------------------------------------------------------------------
   วาด particle/spark/confetti/coin explosion/สายรุ้ง/ฝนดาวตก ที่ 60 FPS
   ทำงานบน <canvas id="fxCanvas"> ที่วางทับทุกอย่าง (pointer-events:none)
   ========================================================================= */
window.App = window.App || {};

App.FX = (function () {
  'use strict';

  let canvas, ctx, W, H, dpr;
  let particles = [];
  let overlays = [];       // เอฟเฟกต์พิเศษต่อเนื่อง (สายรุ้ง/ดาวตก)
  let running = false;

  /* ---------- ตั้งค่า canvas ให้คมทุกความละเอียด ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function init() {
    canvas = document.getElementById('fxCanvas');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    loop();
  }

  /* ---------- ลูปวาดหลัก ---------- */
  function loop() {
    ctx.clearRect(0, 0, W, H);

    // overlays (สายรุ้ง, ดาวตก)
    for (let i = overlays.length - 1; i >= 0; i--) {
      const o = overlays[i];
      o.life -= 1;
      o.draw(o);
      if (o.life <= 0) overlays.splice(i, 1);
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += p.gravity;
      p.x += p.vx; p.y += p.vy;
      p.vx *= p.friction; p.vy *= p.friction;
      p.life -= 1;
      p.rot += p.vr;
      const alpha = Math.max(0, p.life / p.maxLife);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.text) {
        ctx.font = `${p.size}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.text, 0, 0);
      } else {
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      if (p.life <= 0) particles.splice(i, 1);
    }

    requestAnimationFrame(loop);
  }

  /* ---------- ยิง particle รอบจุด ---------- */
  function emit(x, y, opts) {
    opts = opts || {};
    const n = opts.count || 12;
    const colors = opts.colors || ['#ffe066', '#ff6fab', '#7c5cf0', '#5fbf6f', '#ffa94d'];
    for (let i = 0; i < n; i++) {
      const ang = (opts.spread ? (Math.random() - 0.5) * opts.spread : Math.random() * Math.PI * 2);
      const speed = (opts.speed || 4) * (0.4 + Math.random() * 0.9);
      particles.push({
        x, y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - (opts.up || 0),
        gravity: opts.gravity != null ? opts.gravity : 0.15,
        friction: opts.friction != null ? opts.friction : 0.98,
        size: (opts.size || 10) * (0.6 + Math.random() * 0.8),
        color: colors[(Math.random() * colors.length) | 0],
        shape: opts.shape || 'circle',
        text: opts.text || (opts.texts ? opts.texts[(Math.random() * opts.texts.length) | 0] : null),
        life: opts.life || 40,
        maxLife: opts.life || 40,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
      });
    }
  }

  /* ---------- เอฟเฟกต์สำเร็จรูป ---------- */
  const spark = (x, y) => emit(x, y, { count: 14, colors: ['#fff', '#ffe066', '#ffd43b'], speed: 5, size: 8, life: 30, gravity: 0.05 });

  const confetti = (x, y) => emit(x, y || 0, {
    count: 40, shape: 'rect', speed: 6, size: 12, life: 90, up: 6, gravity: 0.18,
    colors: ['#ff6fab', '#7c5cf0', '#5fbf6f', '#ffe066', '#ffa94d', '#4dabf7'],
  });

  const coinBurst = (x, y) => emit(x, y, { count: 10, texts: ['🪙'], speed: 5, size: 26, life: 45, up: 3, gravity: 0.25 });

  const heartBurst = (x, y) => emit(x, y, { count: 8, texts: ['💖'], speed: 4, size: 24, life: 40, up: 2 });

  const emojiBurst = (x, y, emoji) => emit(x, y, { count: 8, texts: [emoji], speed: 4, size: 30, life: 40, up: 2, gravity: 0.2 });

  /* ---------- confetti จากด้านบนทั้งจอ (ฉลองผ่านด่าน) ---------- */
  function celebrate() {
    for (let k = 0; k < 5; k++) {
      setTimeout(() => confetti(Math.random() * W, -10), k * 120);
    }
  }

  /* ---------- สายรุ้งพาดจอ (easter egg) ---------- */
  function rainbow() {
    overlays.push({
      life: 180,
      draw(o) {
        const cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#5fbf6f', '#4dabf7', '#7c5cf0'];
        const alpha = Math.min(1, o.life / 60) * 0.7;
        ctx.save();
        ctx.globalAlpha = alpha;
        const cx = W / 2, cy = H + 40;
        for (let i = 0; i < cols.length; i++) {
          ctx.beginPath();
          ctx.lineWidth = 18;
          ctx.strokeStyle = cols[i];
          ctx.arc(cx, cy, W * 0.55 - i * 20, Math.PI, 0);
          ctx.stroke();
        }
        ctx.restore();
      },
    });
  }

  /* ---------- ฝนดาวตก (easter egg) ---------- */
  function meteorShower() {
    const stars = [];
    for (let i = 0; i < 24; i++) stars.push({ x: Math.random() * W, y: Math.random() * -H, sp: 6 + Math.random() * 8, len: 20 + Math.random() * 40 });
    overlays.push({
      life: 200,
      draw(o) {
        ctx.save();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.globalAlpha = Math.min(1, o.life / 40);
        stars.forEach((s) => {
          s.x += s.sp; s.y += s.sp;
          if (s.y > H) { s.y = -20; s.x = Math.random() * W; }
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.len, s.y - s.len);
          ctx.stroke();
        });
        ctx.restore();
      },
    });
  }

  /* ---------- floating score text (แยกเป็น DOM ใน ui.js ก็ได้ แต่มีเวอร์ชัน canvas ให้ด้วย) ---------- */
  function scoreText(x, y, text, color) {
    particles.push({
      x, y, vx: 0, vy: -1.5, gravity: 0, friction: 1,
      size: 26, color: color || '#ffa94d', text: '' + text,
      life: 50, maxLife: 50, rot: 0, vr: 0,
    });
  }

  return { init, emit, spark, confetti, coinBurst, heartBurst, emojiBurst, celebrate, rainbow, meteorShower, scoreText,
    clear() { particles = []; overlays = []; } };
})();
