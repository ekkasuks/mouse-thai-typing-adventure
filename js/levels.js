/* =========================================================================
   levels.js — ด่านทั้ง 10 (มินิเกม)
   -------------------------------------------------------------------------
   แต่ละด่านเป็นฟังก์ชันรับ `engine` (สร้างโดย game.js) แล้วตั้งค่าเกม
   สัญญา engine ที่ใช้ได้:
     engine.playfield            -> DOM คอนเทนเนอร์ (position:absolute inset:0)
     engine.W() / engine.H()     -> ขนาดสนาม
     engine.difficulty           -> 'easy' | 'normal' | 'hard'
     engine.el(...)              -> App.UI.el
     engine.rand(a,b)            -> สุ่มจำนวนจริง [a,b)
     engine.randi(a,b)           -> สุ่มจำนวนเต็ม [a,b]
     engine.pick(arr)            -> สุ่มสมาชิก
     engine.onUpdate(fn)         -> ลงทะเบียน callback ต่อเฟรม fn(dtMs)
     engine.onCleanup(fn)        -> ลงทะเบียนงานเก็บกวาดตอนจบ
     engine.setTimer(sec, onEnd) -> เริ่มจับเวลา แสดงบน HUD
     engine.setGoals({s2,s3})    -> เกณฑ์คะแนนสำหรับ 2 และ 3 ดาว
     engine.score(pts,x,y,opt)   -> เพิ่มคะแนน (จัดการ combo/particle/เสียง/floating)
     engine.addCoins(n,x,y)      -> เพิ่มเหรียญ
     engine.breakCombo()         -> รีเซ็ตคอมโบ
     engine.loseHeart(x,y)       -> เสียหัวใจ; คืน true ถ้าตาย (เกมจบเอง)
     engine.countClick(n)/countTyped(n) -> นับสถิติ
     engine.win() / engine.lose()-> จบด่าน
   ========================================================================= */
window.App = window.App || {};

App.Levels = (function () {
  'use strict';
  const el = App.UI.el;

  /* ---------- ตรวจว่าเป็นสระ/วรรณยุกต์ลอย (combining) ไหม ---------- */
  function isCombiningThai(ch) {
    const c = ch.codePointAt(0);
    return c === 0x0E31 || (c >= 0x0E34 && c <= 0x0E3A) || (c >= 0x0E47 && c <= 0x0E4E);
  }
  // แสดงสระ/วรรณยุกต์ลอยพร้อมวงกลมจุดให้มองเห็น
  function displayChar(ch) { return isCombiningThai(ch) ? '◌' + ch : ch; }

  /* =========================================================================
     คีย์บอร์ดไทยจำลอง (ใช้ร่วมในด่านพิมพ์)
     สร้างปุ่มจากชุดตัวอักษรที่ให้มา + เดินสายฟังการกดคีย์จริงด้วย
     ========================================================================= */
  function buildKeyboard(engine, chars, onKey, opts) {
    opts = opts || {};
    const wrap = el('.kb', {
      style: {
        display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center',
        maxWidth: '640px', margin: '14px auto 0', padding: '0 8px',
      },
    });
    chars.forEach((ch) => {
      const b = el('button.kb-key', {
        text: displayChar(ch),
        style: {
          fontFamily: 'inherit', fontWeight: '900', fontSize: 'clamp(20px,4vw,30px)',
          minWidth: '52px', minHeight: '54px', border: 'none', borderRadius: '12px',
          background: '#fff', color: '#3a3a5a', cursor: 'pointer',
          boxShadow: '0 4px 0 rgba(0,0,0,.12)',
        },
      });
      b.addEventListener('click', () => { flash(b); onKey(ch); });
      wrap.appendChild(b);
    });
    if (opts.space) {
      const sp = el('button.kb-key', { text: 'เว้นวรรค', style: { fontSize: '18px', minWidth: '120px', minHeight: '54px', border: 'none', borderRadius: '12px', background: '#e9ecf5', fontWeight: '800', cursor: 'pointer', boxShadow: '0 4px 0 rgba(0,0,0,.12)' } });
      sp.addEventListener('click', () => { flash(sp); onKey(' '); });
      wrap.appendChild(sp);
    }
    // ฟังคีย์บอร์ดจริง
    const keyHandler = (e) => {
      if (e.key && e.key.length === 1) onKey(e.key);
      else if (e.key === ' ') { e.preventDefault(); onKey(' '); }
    };
    window.addEventListener('keydown', keyHandler);
    engine.onCleanup(() => window.removeEventListener('keydown', keyHandler));

    function flash(b) {
      b.style.transform = 'translateY(3px)';
      b.style.background = '#ffe066';
      setTimeout(() => { b.style.transform = ''; b.style.background = '#fff'; }, 120);
    }
    return wrap;
  }

  /* ---------- ตัวช่วยวางกล่องเป้าหมาย (คำ/ตัวอักษร) ---------- */
  function promptBox() {
    return el('.prompt-box', {}, [
      el('.label', { text: 'เป้าหมาย' }),
      el('.target'),
      el('.typed'),
    ]);
  }

  /* ---------- โบนัสสุ่มระหว่างเล่น (กล่องสมบัติ/ดาวลอย) ---------- */
  function maybeSpawnBonus(engine, layer) {
    if (Math.random() < 0.12) {
      const bonus = engine.pick(['🎁', '💎', '🌟']);
      const x = engine.rand(60, engine.W() - 60), y = engine.rand(80, engine.H() - 120);
      const b = el('.clickable', { text: bonus, style: { left: x + 'px', top: y + 'px', fontSize: '44px' } });
      b.addEventListener('click', () => {
        engine.addCoins(engine.randi(5, 15), x, y);
        App.FX.emojiBurst(x, y, bonus);
        b.remove();
      });
      layer.appendChild(b);
      setTimeout(() => b.remove(), 4000);
    }
  }

  /* =========================================================================
     ด่าน 1 — สวนคลิกสนุก (Mouse Click Garden)
     ========================================================================= */
  function clickGarden(engine) {
    engine.setGoals({ s2: 250, s3: 400 });
    const layer = el('.pf-layer');
    engine.playfield.appendChild(layer);
    const good = ['🦋', '🌸', '🎈', '🍎', '🍓', '🌻', '🍇'];
    const bad = ['🐝', '🐛'];
    let spawnT = 0;
    const spawnEvery = engine.difficulty === 'hard' ? 620 : engine.difficulty === 'easy' ? 900 : 760;

    engine.setTimer(40, () => engine.win());

    function spawn() {
      const isBad = Math.random() < 0.16;
      const emoji = isBad ? engine.pick(bad) : engine.pick(good);
      const x = engine.rand(50, engine.W() - 50);
      const y = engine.rand(90, engine.H() - 70);
      const node = el('.clickable', { text: emoji, style: { left: x + 'px', top: y + 'px' } });
      const drift = engine.rand(-0.4, 0.4), fall = engine.rand(0.2, 0.6);
      let px = x, py = y, alive = 4000;
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        engine.countClick(1);
        if (isBad) {
          App.Audio.play('wrong');
          engine.breakCombo();
          engine.loseHeart(px, py);
        } else {
          engine.score(15, px, py);
          App.FX.emojiBurst(px, py, emoji);
        }
        node.remove();
      });
      layer.appendChild(node);
      const up = (dt) => {
        alive -= dt; px += drift; py += fall;
        node.style.left = px + 'px'; node.style.top = py + 'px';
        if (alive <= 0 || py > engine.H() + 40) { node.remove(); engine._off(up); }
      };
      engine.onUpdate(up);
    }

    engine.onUpdate((dt) => {
      spawnT += dt;
      if (spawnT >= spawnEvery) { spawnT = 0; spawn(); maybeSpawnBonus(engine, layer); }
    });
  }

  /* =========================================================================
     ด่าน 2 — ป๊อปฟองอากาศ (Bubble Pop) มีตัวอักษรไทยในฟอง
     ========================================================================= */
  function bubblePop(engine) {
    engine.setGoals({ s2: 260, s3: 420 });
    const layer = el('.pf-layer');
    engine.playfield.appendChild(layer);
    let spawnT = 0;
    const spawnEvery = engine.difficulty === 'hard' ? 560 : 720;
    engine.setTimer(40, () => engine.win());

    function spawn() {
      const ch = engine.pick(App.Data.THAI_CONSONANTS);
      const x = engine.rand(50, engine.W() - 50);
      let py = engine.H() + 40;
      const node = el('.clickable.bubble', { text: ch, style: { left: x + 'px', top: py + 'px' } });
      const rise = engine.rand(0.7, 1.4), sway = engine.rand(0.3, 0.8), phase = Math.random() * 6;
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        engine.countClick(1);
        engine.score(16, x, py);
        App.Audio.play('pop');
        App.FX.spark(x, py);
        node.remove(); engine._off(up);
      });
      layer.appendChild(node);
      let t = 0;
      const up = (dt) => {
        t += dt / 1000; py -= rise;
        node.style.top = py + 'px';
        node.style.left = (x + Math.sin(t * 2 + phase) * sway * 20) + 'px';
        if (py < -60) { node.remove(); engine._off(up); }
      };
      engine.onUpdate(up);
    }
    engine.onUpdate((dt) => { spawnT += dt; if (spawnT >= spawnEvery) { spawnT = 0; spawn(); } });
  }

  /* =========================================================================
     ด่าน 3 — ลากของเข้าตะกร้า (Drag & Drop)
     ========================================================================= */
  function dragDrop(engine) {
    engine.setGoals({ s2: 160, s3: 240 });
    const layer = el('.pf-layer');
    engine.playfield.appendChild(layer);
    const toys = ['🧸', '🚗', '⚽', '🪀', '🧩', '🎨', '🪁', '🎁'];
    const need = engine.difficulty === 'hard' ? 12 : 10;
    let delivered = 0;

    const basket = el('.basket', { text: '🧺' });
    layer.appendChild(basket);

    const hint = el('.maze-hint', { text: `ลากของเล่นเข้าตะกร้า (0/${need})` });
    engine.playfield.appendChild(hint);

    function basketRect() { return basket.getBoundingClientRect(); }

    function spawnToy() {
      const emoji = engine.pick(toys);
      const x = engine.rand(60, engine.W() - 60);
      const y = engine.rand(90, engine.H() * 0.55);
      const node = el('.drag-item', { text: emoji, style: { left: x + 'px', top: y + 'px' } });
      layer.appendChild(node);
      let dragging = false;

      function down(e) {
        e.preventDefault(); dragging = true; node.classList.add('dragging');
        App.Audio.play('click'); engine.countClick(1);
      }
      function move(e) {
        if (!dragging) return;
        const p = point(e);
        const r = engine.playfield.getBoundingClientRect();
        node.style.left = (p.x - r.left) + 'px';
        node.style.top = (p.y - r.top) + 'px';
        const br = basketRect();
        basket.classList.toggle('over', p.x > br.left && p.x < br.right && p.y > br.top - 20 && p.y < br.bottom);
      }
      function up(e) {
        if (!dragging) return; dragging = false; node.classList.remove('dragging');
        basket.classList.remove('over');
        const p = point(e); const br = basketRect();
        if (p.x > br.left && p.x < br.right && p.y > br.top - 30 && p.y < br.bottom) {
          delivered++;
          engine.score(20);
          App.FX.emojiBurst(br.left + br.width / 2 - engine.playfield.getBoundingClientRect().left, br.top - engine.playfield.getBoundingClientRect().top, emoji);
          App.Audio.play('coin');
          basket.classList.add('over'); setTimeout(() => basket.classList.remove('over'), 200);
          node.remove();
          hint.textContent = `ลากของเล่นเข้าตะกร้า (${delivered}/${need})`;
          if (delivered >= need) engine.win();
          else spawnToy();
        }
      }
      node.addEventListener('mousedown', down);
      node.addEventListener('touchstart', down, { passive: false });
      window.addEventListener('mousemove', move);
      window.addEventListener('touchmove', move, { passive: false });
      window.addEventListener('mouseup', up);
      window.addEventListener('touchend', up);
      engine.onCleanup(() => {
        window.removeEventListener('mousemove', move);
        window.removeEventListener('touchmove', move);
        window.removeEventListener('mouseup', up);
        window.removeEventListener('touchend', up);
      });
    }
    function point(e) {
      const t = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0]) || e;
      return { x: t.clientX, y: t.clientY };
    }
    // ปล่อยของเล่น 3 ชิ้นพร้อมกัน
    spawnToy(); spawnToy(); spawnToy();
  }

  /* =========================================================================
     ด่าน 4 — ตามหาตัวอักษร (Find The Letter)
     แสดงตัวอักษรเป้าหมาย แล้วให้หาตัวเดียวกันในสนามที่เต็มไปด้วยตัวลวง
     ========================================================================= */
  function findLetter(engine) {
    engine.setGoals({ s2: 6, s3: 9 });
    const layer = el('.pf-layer');
    engine.playfield.appendChild(layer);
    const box = el('.prompt-box', {}, [ el('.label', { text: 'หาตัวอักษรนี้' }), el('.target') ]);
    engine.playfield.appendChild(box);
    const targetEl = box.querySelector('.target');
    const rounds = engine.difficulty === 'hard' ? 12 : 10;
    let round = 0;

    function nextRound() {
      if (round >= rounds) { engine.win(); return; }
      round++;
      layer.innerHTML = '';
      const target = engine.pick(App.Data.THAI_CONSONANTS);
      targetEl.textContent = target;
      const count = 10 + round; // ตัวลวงเพิ่มตามรอบ
      let placedTarget = false;
      const targetIndex = engine.randi(0, count - 1);
      for (let i = 0; i < count; i++) {
        const isTarget = i === targetIndex;
        const ch = isTarget ? target : engine.pick(App.Data.THAI_CONSONANTS.filter((c) => c !== target));
        if (isTarget) placedTarget = true;
        const x = engine.rand(40, engine.W() - 40);
        const y = engine.rand(150, engine.H() - 50);
        const node = el('.clickable', { text: ch, style: { left: x + 'px', top: y + 'px', fontSize: '40px' } });
        node.addEventListener('click', (e) => {
          e.stopPropagation();
          engine.countClick(1);
          if (isTarget) {
            engine.score(1, x, y, { raw: true, points: 40 });
            App.Audio.play('correct'); App.FX.spark(x, y);
            nextRound();
          } else {
            App.Audio.play('wrong'); engine.breakCombo();
            node.style.opacity = 0.25;
            engine.loseHeart(x, y);
          }
        });
        layer.appendChild(node);
      }
      if (!placedTarget) { /* กันพลาด */ }
    }
    nextRound();
  }

  /* =========================================================================
     ด่าน 5 — ฮีโร่คีย์บอร์ด (Thai Keyboard Hero)
     สุ่มพยัญชนะ แล้วให้กดปุ่มให้ตรง (คลิกบนคีย์บอร์ดจำลอง หรือกดคีย์จริง)
     ========================================================================= */
  function keyboardHero(engine) {
    engine.setGoals({ s2: 300, s3: 500 });
    const box = el('.prompt-box', {}, [ el('.label', { text: 'กดพยัญชนะนี้' }), el('.target') ]);
    engine.playfield.appendChild(box);
    const targetEl = box.querySelector('.target');
    let target = '';
    let solved = 0;

    engine.setTimer(45, () => engine.win());

    function next() {
      target = engine.pick(App.Data.THAI_CONSONANTS);
      targetEl.textContent = target;
      targetEl.style.animation = 'none'; void targetEl.offsetWidth; targetEl.style.animation = 'keyPop .3s ease';
    }
    const kb = buildKeyboard(engine, App.Data.THAI_CONSONANTS, (ch) => {
      engine.countTyped(1);
      if (ch === target) {
        solved++;
        engine.score(20);
        App.Audio.play('correct');
        next();
      } else {
        App.Audio.play('wrong'); engine.breakCombo();
      }
    });
    engine.playfield.appendChild(kb);
    next();
  }

  /* =========================================================================
     ด่าน 6 — พิมพ์คำศัพท์ (Typing Words)
     ========================================================================= */
  function typeWords(engine) { typingLevel(engine, App.Data.WORDS, 6, { s2: 3, s3: 5 }); }

  /* =========================================================================
     ด่าน 7 — พิมพ์ประโยค (Typing Sentences)
     ========================================================================= */
  function typeSentence(engine) { typingLevel(engine, App.Data.SENTENCES, 4, { s2: 2, s3: 3 }, true); }

  /* ---------- ตรรกะร่วมของด่านพิมพ์ (คำ/ประโยค) ---------- */
  function typingLevel(engine, pool, count, goals, hasSpace) {
    engine.setGoals(goals);
    const box = promptBox();
    engine.playfield.appendChild(box);
    const targetEl = box.querySelector('.target');
    const typedEl = box.querySelector('.typed');
    box.querySelector('.label').textContent = hasSpace ? 'พิมพ์ประโยคนี้' : 'พิมพ์คำนี้';

    let target, chars, idx, done = 0;
    let kb = null;

    function loadWord() {
      target = engine.pick(pool);
      chars = Array.from(target);
      idx = 0;
      render();
      buildKb();
    }
    function render() {
      // แสดงคำพร้อมไฮไลต์ตัวถัดไป
      targetEl.innerHTML = chars.map((c, i) =>
        `<span style="opacity:${i < idx ? 0.35 : 1};color:${i === idx ? '#ff6fab' : ''}">${displayChar(c)}</span>`
      ).join('');
      typedEl.innerHTML = Array.from(target).slice(0, idx).join('') + '<span class="cursor">▌</span>';
    }
    function buildKb() {
      if (kb) kb.remove();
      // ปุ่ม = ตัวอักษรไม่ซ้ำในคำ + ตัวลวง 2 ตัว
      const uniq = Array.from(new Set(chars.filter((c) => c !== ' ')));
      const distractors = App.Data.THAI_CONSONANTS.filter((c) => !uniq.includes(c));
      const set = uniq.concat(shuffle(distractors).slice(0, 3));
      shuffleInPlace(set);
      kb = buildKeyboard(engine, set, onKey, { space: hasSpace });
      engine.playfield.appendChild(kb);
    }
    function onKey(ch) {
      engine.countTyped(1);
      const need = chars[idx];
      if (ch === need || (need === ' ' && ch === ' ')) {
        idx++;
        engine.score(6);
        App.Audio.play('type');
        render();
        if (idx >= chars.length) {
          done++;
          engine.score(30);
          App.Audio.play('correct');
          App.FX.confetti(engine.W() / 2, 60);
          if (done >= count) { setTimeout(() => engine.win(), 400); }
          else setTimeout(loadWord, 500);
        }
      } else {
        App.Audio.play('wrong');
        engine.breakCombo();
        box.style.animation = 'none'; void box.offsetWidth;
        box.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 200 });
      }
    }
    loadWord();
  }

  /* =========================================================================
     ด่าน 8 — ผจญภัยเขาวงกต (Maze Adventure)
     เดินด้วยลูกศร/ปุ่มบนจอ เก็บเหรียญ ไปให้ถึงธง
     ========================================================================= */
  function maze(engine) {
    engine.setGoals({ s2: 60, s3: 120 });
    const cols = 11, rows = 9;
    const grid = genMaze(cols, rows);
    const canvas = el('canvas.pf-canvas');
    engine.playfield.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let cell = 40, ox = 0, oy = 40;

    let px = 0, py = 0;                 // ตำแหน่งผู้เล่น (ช่อง)
    const goal = { x: cols - 1, y: rows - 1 };
    const coins = {};
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if ((x + y) % 3 === 0 && !(x === 0 && y === 0) && !(x === goal.x && y === goal.y)) coins[x + ',' + y] = true;
    }
    const charEmoji = App.Data.getChar(App.Storage.load().selectedChar).emoji;

    function resize() {
      const w = engine.W(), h = engine.H() - 120;
      cell = Math.floor(Math.min(w / cols, h / rows));
      ox = (engine.W() - cell * cols) / 2; oy = 70;
      canvas.width = engine.W(); canvas.height = engine.H();
      draw();
    }
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#7c5cf0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const c = grid[y][x], gx = ox + x * cell, gy = oy + y * cell;
        ctx.beginPath();
        if (c.walls.top) { ctx.moveTo(gx, gy); ctx.lineTo(gx + cell, gy); }
        if (c.walls.left) { ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + cell); }
        if (c.walls.right) { ctx.moveTo(gx + cell, gy); ctx.lineTo(gx + cell, gy + cell); }
        if (c.walls.bottom) { ctx.moveTo(gx, gy + cell); ctx.lineTo(gx + cell, gy + cell); }
        ctx.stroke();
      }
      // เหรียญ
      ctx.font = (cell * 0.5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const k in coins) { const [cx, cy] = k.split(',').map(Number); ctx.fillText('🪙', ox + cx * cell + cell / 2, oy + cy * cell + cell / 2); }
      // ธง
      ctx.font = (cell * 0.7) + 'px sans-serif';
      ctx.fillText('🚩', ox + goal.x * cell + cell / 2, oy + goal.y * cell + cell / 2);
      // ผู้เล่น
      ctx.fillText(charEmoji, ox + px * cell + cell / 2, oy + py * cell + cell / 2);
    }
    function tryMove(dx, dy) {
      const c = grid[py][px];
      if (dx === 1 && c.walls.right) return;
      if (dx === -1 && c.walls.left) return;
      if (dy === 1 && c.walls.bottom) return;
      if (dy === -1 && c.walls.top) return;
      px += dx; py += dy;
      App.Audio.play('click');
      const key = px + ',' + py;
      if (coins[key]) { delete coins[key]; engine.addCoins(5); engine.score(10); App.FX.coinBurst(ox + px * cell + cell / 2, oy + py * cell + cell / 2); }
      draw();
      if (px === goal.x && py === goal.y) { App.FX.celebrate(); engine.win(); }
    }
    const keyH = (e) => {
      if (['ArrowUp', 'w'].includes(e.key)) { e.preventDefault(); tryMove(0, -1); }
      else if (['ArrowDown', 's'].includes(e.key)) { e.preventDefault(); tryMove(0, 1); }
      else if (['ArrowLeft', 'a'].includes(e.key)) { e.preventDefault(); tryMove(-1, 0); }
      else if (['ArrowRight', 'd'].includes(e.key)) { e.preventDefault(); tryMove(1, 0); }
    };
    window.addEventListener('keydown', keyH);
    engine.onCleanup(() => window.removeEventListener('keydown', keyH));

    // ปุ่มทิศทางบนจอ (สำหรับเมาส์/แท็บเล็ต)
    const pad = el('.dpad', { style: { position: 'absolute', bottom: '14px', left: '50%', transform: 'translateX(-50%)', display: 'grid', gridTemplateColumns: 'repeat(3,60px)', gridTemplateRows: 'repeat(2,60px)', gap: '6px', zIndex: 20 } });
    const mk = (label, dx, dy, col, row) => {
      const b = el('button.btn.small', { text: label, style: { gridColumn: col, gridRow: row, padding: '0', minHeight: '58px' } });
      b.addEventListener('click', () => tryMove(dx, dy));
      pad.appendChild(b);
    };
    mk('⬆️', 0, -1, '2', '1'); mk('⬅️', -1, 0, '1', '2'); mk('➡️', 1, 0, '3', '2'); mk('⬇️', 0, 1, '2', '2');
    engine.playfield.appendChild(pad);

    engine.playfield.appendChild(el('.maze-hint', { text: '🌀 พาตัวละครไปหาธง 🚩 (ใช้ลูกศรหรือปุ่ม)' }));
    resize();
    window.addEventListener('resize', resize);
    engine.onCleanup(() => window.removeEventListener('resize', resize));
  }

  /* =========================================================================
     ด่าน 9 — วิ่งล่าสมบัติ (Treasure Run)
     ตัวละครวิ่งอัตโนมัติ มีสิ่งกีดขวางเข้ามา พิมพ์คำให้ครบเพื่อกระโดดข้าม
     ========================================================================= */
  function treasureRun(engine) {
    engine.setGoals({ s2: 150, s3: 260 });
    const canvas = el('canvas.pf-canvas');
    engine.playfield.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const box = promptBox();
    box.querySelector('.label').textContent = 'พิมพ์คำเพื่อกระโดด!';
    engine.playfield.appendChild(box);
    const targetEl = box.querySelector('.target'), typedEl = box.querySelector('.typed');

    const charEmoji = App.Data.getChar(App.Storage.load().selectedChar).emoji;
    let groundY = 0, runnerX = 90, runnerY = 0, vy = 0, jumping = false;
    let obstacles = [];
    let target, chars, idx;
    let cleared = 0;
    const needClears = engine.difficulty === 'hard' ? 10 : 8;
    let spawnGap = 0;
    let kb;

    engine.setTimer(60, () => engine.win());

    function resize() { canvas.width = engine.W(); canvas.height = engine.H(); groundY = canvas.height - 120; if (!jumping) runnerY = groundY; }
    resize(); window.addEventListener('resize', resize);
    engine.onCleanup(() => window.removeEventListener('resize', resize));

    function newWord() {
      target = engine.pick(App.Data.WORDS.filter((w) => Array.from(w).length <= 5));
      chars = Array.from(target); idx = 0;
      renderWord(); buildKb();
    }
    function renderWord() {
      targetEl.innerHTML = chars.map((c, i) => `<span style="opacity:${i < idx ? .35 : 1};color:${i === idx ? '#ff6fab' : ''}">${displayChar(c)}</span>`).join('');
      typedEl.innerHTML = Array.from(target).slice(0, idx).join('') + '<span class="cursor">▌</span>';
    }
    function buildKb() {
      if (kb) kb.remove();
      const uniq = Array.from(new Set(chars));
      const set = uniq.concat(shuffle(App.Data.THAI_CONSONANTS.filter((c) => !uniq.includes(c))).slice(0, 3));
      shuffleInPlace(set);
      kb = buildKeyboard(engine, set, onKey);
      engine.playfield.appendChild(kb);
    }
    function onKey(ch) {
      engine.countTyped(1);
      if (ch === chars[idx]) {
        idx++; App.Audio.play('type'); renderWord();
        if (idx >= chars.length) { doJump(); engine.score(20); cleared++; App.Audio.play('correct'); if (cleared >= needClears) setTimeout(() => engine.win(), 300); else newWord(); }
      } else { App.Audio.play('wrong'); engine.breakCombo(); }
    }
    function doJump() { if (!jumping) { jumping = true; vy = -14; } }

    function spawnObstacle() { obstacles.push({ x: canvas.width + 40, emoji: engine.pick(['🌵', '🪨', '🕳️', '📦']) }); }

    engine.onUpdate((dt) => {
      // ฟิสิกส์กระโดด
      if (jumping) { runnerY += vy; vy += 0.7; if (runnerY >= groundY) { runnerY = groundY; jumping = false; vy = 0; } }
      // เลื่อนสิ่งกีดขวาง
      const speed = 3 + cleared * 0.15;
      obstacles.forEach((o) => o.x -= speed);
      obstacles = obstacles.filter((o) => {
        if (o.x < runnerX + 30 && o.x > runnerX - 30) {
          if (!jumping && runnerY >= groundY - 5) {
            // ชน
            App.Audio.play('hurt'); engine.breakCombo();
            const dead = engine.loseHeart(runnerX, groundY);
            o.x = -999; // เอาออก
            return false;
          }
        }
        return o.x > -60;
      });
      spawnGap += dt;
      if (spawnGap > 1500) { spawnGap = 0; spawnObstacle(); }
      // วาด
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // พื้น
      ctx.fillStyle = '#8ce99a'; ctx.fillRect(0, groundY + 30, canvas.width, canvas.height - groundY);
      ctx.font = '48px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      obstacles.forEach((o) => ctx.fillText(o.emoji, o.x, groundY + 6));
      // นักวิ่ง
      ctx.font = '54px sans-serif';
      ctx.save(); ctx.translate(runnerX, runnerY);
      const bob = jumping ? 0 : Math.sin(Date.now() / 90) * 3;
      ctx.fillText(charEmoji, 0, bob);
      ctx.restore();
    });
    newWord();
  }

  /* =========================================================================
     ด่าน 10 — บอสใหญ่ (Boss Stage) รวมทุกทักษะ
     บอสมีพลังชีวิต; ทำภารกิจสุ่ม (คลิก/พิมพ์) เพื่อโจมตี; บอสโจมตีตามเวลา
     ========================================================================= */
  function boss(engine) {
    engine.setGoals({ s2: 400, s3: 700 });
    const layer = el('.pf-layer');
    engine.playfield.appendChild(layer);

    let hp = 100, maxHp = 100;
    const bossEmoji = '👹';
    const bar = el('div', { style: { position: 'absolute', top: '10px', left: '50%', transform: 'translateX(-50%)', width: '70%', maxWidth: '480px', height: '22px', background: '#eee', borderRadius: '999px', overflow: 'hidden', boxShadow: '0 3px 0 rgba(0,0,0,.15)', zIndex: 30 } });
    const barFill = el('div', { style: { height: '100%', width: '100%', background: 'linear-gradient(90deg,#ff6b6b,#ff8787)', transition: 'width .2s' } });
    bar.appendChild(barFill);
    layer.appendChild(bar);

    const bossNode = el('div', { text: bossEmoji, style: { position: 'absolute', top: '46px', left: '50%', transform: 'translateX(-50%)', fontSize: 'clamp(70px,16vw,120px)', filter: 'drop-shadow(0 6px 6px rgba(0,0,0,.3))', zIndex: 20 } });
    layer.appendChild(bossNode);

    const taskLayer = el('.pf-layer');
    engine.playfield.appendChild(taskLayer);

    function hurtBoss(n, x, y) {
      hp = Math.max(0, hp - n);
      barFill.style.width = (hp / maxHp * 100) + '%';
      bossNode.animate([{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.12) rotate(4deg)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 200 });
      App.FX.emojiBurst(x || engine.W() / 2, y || 120, '💥');
      if (hp <= 0) { App.FX.celebrate(); engine.win(); }
    }

    // ภารกิจสุ่ม
    function nextTask() {
      if (hp <= 0) return;
      taskLayer.innerHTML = '';
      const kind = engine.pick(['click', 'click', 'type']);
      if (kind === 'click') {
        // คลิกเป้า 5 อัน
        let need = 5;
        const hint = el('.maze-hint', { text: 'คลิกเป้าหมายให้หมด! 🎯' });
        taskLayer.appendChild(hint);
        for (let i = 0; i < need; i++) {
          const x = engine.rand(50, engine.W() - 50), y = engine.rand(220, engine.H() - 80);
          const t = el('.clickable', { text: engine.pick(['⭐', '💫', '🔮', '🍬']), style: { left: x + 'px', top: y + 'px' } });
          t.addEventListener('click', (e) => {
            e.stopPropagation(); engine.countClick(1); engine.score(12, x, y);
            App.FX.spark(x, y); t.remove();
            hurtBoss(6, x, y);
            if (--need <= 0) setTimeout(nextTask, 300);
          });
          taskLayer.appendChild(t);
        }
      } else {
        // พิมพ์คำ 1 คำ
        const word = engine.pick(App.Data.WORDS.filter((w) => Array.from(w).length <= 4));
        const chars = Array.from(word); let idx = 0;
        const pbox = promptBox();
        pbox.style.marginTop = '150px';
        pbox.querySelector('.label').textContent = 'พิมพ์เพื่อโจมตี!';
        taskLayer.appendChild(pbox);
        const tEl = pbox.querySelector('.target'), tyEl = pbox.querySelector('.typed');
        const rnd = () => { tEl.innerHTML = chars.map((c, i) => `<span style="opacity:${i < idx ? .35 : 1};color:${i === idx ? '#ff6fab' : ''}">${displayChar(c)}</span>`).join(''); tyEl.innerHTML = Array.from(word).slice(0, idx).join('') + '<span class="cursor">▌</span>'; };
        rnd();
        const uniq = Array.from(new Set(chars));
        const set = uniq.concat(shuffle(App.Data.THAI_CONSONANTS.filter((c) => !uniq.includes(c))).slice(0, 3));
        shuffleInPlace(set);
        const kb = buildKeyboard(engine, set, (ch) => {
          engine.countTyped(1);
          if (ch === chars[idx]) { idx++; App.Audio.play('type'); rnd(); if (idx >= chars.length) { engine.score(30); hurtBoss(18, engine.W() / 2, 120); App.Audio.play('correct'); setTimeout(nextTask, 300); } }
          else { App.Audio.play('wrong'); engine.breakCombo(); }
        });
        taskLayer.appendChild(kb);
      }
    }

    // บอสโจมตีเป็นระยะ (เสียหัวใจถ้าไม่รีบ) — ทุก 12 วิ
    let atkT = 0;
    engine.onUpdate((dt) => {
      atkT += dt;
      if (atkT > 12000) {
        atkT = 0;
        bossNode.animate([{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.3)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 400 });
        App.Audio.play('hurt');
        engine.loseHeart(engine.W() / 2, engine.H() / 2);
      }
    });
    nextTask();
  }

  /* =========================================================================
     เครื่องมือช่วย: สร้างเขาวงกต (recursive backtracker)
     ========================================================================= */
  function genMaze(cols, rows) {
    const grid = [];
    for (let y = 0; y < rows; y++) { const r = []; for (let x = 0; x < cols; x++) r.push({ x, y, visited: false, walls: { top: true, right: true, bottom: true, left: true } }); grid.push(r); }
    const stack = []; let cur = grid[0][0]; cur.visited = true;
    const neighbors = (c) => {
      const list = [];
      if (c.y > 0 && !grid[c.y - 1][c.x].visited) list.push(['top', grid[c.y - 1][c.x]]);
      if (c.x < cols - 1 && !grid[c.y][c.x + 1].visited) list.push(['right', grid[c.y][c.x + 1]]);
      if (c.y < rows - 1 && !grid[c.y + 1][c.x].visited) list.push(['bottom', grid[c.y + 1][c.x]]);
      if (c.x > 0 && !grid[c.y][c.x - 1].visited) list.push(['left', grid[c.y][c.x - 1]]);
      return list;
    };
    do {
      const nb = neighbors(cur);
      if (nb.length) {
        const [dir, next] = nb[(Math.random() * nb.length) | 0];
        const opp = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' }[dir];
        cur.walls[dir] = false; next.walls[opp] = false;
        stack.push(cur); next.visited = true; cur = next;
      } else cur = stack.pop();
    } while (stack.length || neighbors(cur).length);
    return grid;
  }

  /* ---------- shuffle helper ---------- */
  function shuffle(a) { return shuffleInPlace(a.slice()); }
  function shuffleInPlace(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- ทะเบียนด่าน (map จาก type -> ฟังก์ชัน) ---------- */
  return {
    clickGarden, bubblePop, dragDrop, findLetter, keyboardHero,
    typeWords, typeSentence, maze, treasureRun, boss,
  };
})();
