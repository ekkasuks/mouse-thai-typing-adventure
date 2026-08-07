/* =========================================================================
   ui.js — เครื่องมือสร้าง UI ที่ใช้ร่วมกัน (DOM helper, HUD, modal, toast, วงล้อ)
   ========================================================================= */
window.App = window.App || {};

App.UI = (function () {
  'use strict';

  /* ---------- helper สร้าง element แบบสั้น ---------- */
  // el('div.class#id', {attr}, [children|text])
  function el(sel, attrs, children) {
    const parts = sel.split(/(?=[.#])/);
    const tag = parts[0].match(/^[a-z0-9]+/i) ? parts[0].replace(/[.#].*/, '') : 'div';
    const node = document.createElement(tag || 'div');
    parts.forEach((p) => {
      if (p[0] === '.') node.classList.add(p.slice(1));
      else if (p[0] === '#') node.id = p.slice(1);
    });
    if (attrs) {
      for (const k in attrs) {
        if (k === 'html') node.innerHTML = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'onclick') node.addEventListener('click', attrs[k]);
        else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else if (k === 'style' && typeof attrs[k] === 'object') Object.assign(node.style, attrs[k]);
        else node.setAttribute(k, attrs[k]);
      }
    }
    if (children != null) {
      if (Array.isArray(children)) children.forEach((c) => c && node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
      else if (typeof children === 'string') node.textContent = children;
      else node.appendChild(children);
    }
    return node;
  }

  /* ---------- toast แจ้งเตือน ---------- */
  function toast(msg, emoji) {
    let root = document.getElementById('toastRoot');
    if (!root) { root = el('div#toastRoot'); document.body.appendChild(root); }
    const t = el('.toast', {}, [ el('span', { text: emoji || '🎉' }), el('span', { text: msg }) ]);
    root.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ---------- modal กลางจอ ---------- */
  const modalRoot = () => document.getElementById('modalRoot');

  function showModal(node) {
    const root = modalRoot();
    root.innerHTML = '';
    root.appendChild(node);
    root.classList.remove('hidden');
  }
  function closeModal() {
    const root = modalRoot();
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  /* ---------- floating score (DOM) เหนือจุด x,y ---------- */
  function floatScore(parent, x, y, text, color) {
    const f = el('.float-score', { text: '' + text, style: { left: x + 'px', top: y + 'px', color: color || '' } });
    parent.appendChild(f);
    setTimeout(() => f.remove(), 900);
  }

  /* ---------- แถบหัวใจ ---------- */
  function heartsHTML(cur, max) {
    let s = '';
    for (let i = 0; i < max; i++) s += (i < cur ? '❤️' : '🤍');
    return s;
  }

  /* =========================================================================
     วงล้อโชคดี (หลังจบด่าน)
     segments: [{label, emoji, apply(reward)}]
     ========================================================================= */
  function luckyWheel(onDone) {
    const segments = [
      { label: '+20 เหรียญ', emoji: '🪙', color: '#ffe066', reward: { coins: 20 } },
      { label: '+1 ดาว',     emoji: '⭐', color: '#7c5cf0', reward: { stars: 1 } },
      { label: '+30 EXP',    emoji: '✨', color: '#5fbf6f', reward: { exp: 30 } },
      { label: '+50 เหรียญ', emoji: '💰', color: '#ffa94d', reward: { coins: 50 } },
      { label: 'โบนัส!',     emoji: '🎁', color: '#ff6fab', reward: { coins: 30, exp: 20 } },
      { label: '+10 เหรียญ', emoji: '🪙', color: '#4dabf7', reward: { coins: 10 } },
    ];
    const N = segments.length;
    const canvas = el('canvas#wheelCanvas', { width: 260, height: 260 });
    const wrap = el('.wheel-wrap', {}, [ el('.wheel-pointer', { text: '🔻' }), canvas ]);

    // วาดวงล้อ
    const c = canvas.getContext('2d');
    const R = 130, cx = 130, cy = 130;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((i + 1) / N) * Math.PI * 2 - Math.PI / 2;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a0, a1); c.closePath();
      c.fillStyle = segments[i].color; c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
      // ไอคอน
      const am = (a0 + a1) / 2;
      c.save(); c.translate(cx + Math.cos(am) * R * 0.62, cy + Math.sin(am) * R * 0.62);
      c.font = '26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(segments[i].emoji, 0, 0); c.restore();
    }

    const btn = el('button.btn.yellow', { text: '🎡 หมุน!' });
    let spun = false;
    btn.addEventListener('click', () => {
      if (spun) return; spun = true; btn.disabled = true;
      const pick = (Math.random() * N) | 0;
      const spins = 5;
      const segAngle = 360 / N;
      // ให้ช่องที่เลือกไปหยุดตรงหัวลูกศร (บนสุด)
      const target = spins * 360 + (360 - (pick * segAngle + segAngle / 2));
      canvas.style.transform = `rotate(${target}deg)`;
      App.Audio.play('spin');
      let ticks = 0;
      const ti = setInterval(() => { App.Audio.play('spin'); if (++ticks > 8) clearInterval(ti); }, 300);
      setTimeout(() => {
        App.Audio.play('win');
        App.FX.confetti(window.innerWidth / 2, 40);
        onDone(segments[pick].reward, segments[pick].label);
      }, 4200);
    });

    return el('.modal', {}, [
      el('h2', { text: '🎡 วงล้อโชคดี!' }),
      el('p', { text: 'หมุนเพื่อรับรางวัลพิเศษ', style: { color: '#6b6b8a', fontWeight: 700 } }),
      wrap,
      btn,
    ]);
  }

  return { el, toast, showModal, closeModal, floatScore, heartsHTML, luckyWheel };
})();
