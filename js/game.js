/* =========================================================================
   game.js — แกนหลักของเกม: router หน้าจอ, engine เล่นด่าน, ระบบความก้าวหน้า
   -------------------------------------------------------------------------
   ผูกทุกโมดูลเข้าด้วยกัน + จัดการ EXP/level/รางวัล/badge/achievement/daily/
   easter egg / วงล้อโชคดี และบันทึกลง LocalStorage
   ========================================================================= */
window.App = window.App || {};

(function () {
  'use strict';
  const el = App.UI.el;
  const D = App.Data;
  const S = App.Storage;

  /* ======================= สถานะระดับเกม ======================= */
  const screensRoot = () => document.getElementById('screens');
  const hud = () => document.getElementById('hud');

  let save = S.load();

  /* ---------- บันทึกวันที่เล่นวันนี้ (สำหรับ achievement 7 วัน) ---------- */
  function todayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  function markPlayedToday() {
    const k = todayKey();
    if (!save.stats.daysPlayed.includes(k)) { save.stats.daysPlayed.push(k); S.save(); }
  }

  /* =========================================================================
     ระบบรางวัล / เลเวล / ปลดล็อก
     ========================================================================= */
  function applyReward(r, opts) {
    opts = opts || {};
    if (r.coins) { save.coins += r.coins; save.stats.coinsEver = (save.stats.coinsEver || 0) + r.coins; }
    if (r.exp) { save.exp += r.exp; levelUpCheck(); }
    if (r.stars) { save.stars += r.stars; }  // ดาวโบนัส (นอกเหนือดาวด่าน)
    S.save();
    refreshHUD();
    if (!opts.silent) {
      const parts = [];
      if (r.coins) parts.push(`+${r.coins}🪙`);
      if (r.exp) parts.push(`+${r.exp}✨`);
      if (r.stars) parts.push(`+${r.stars}⭐`);
      if (parts.length) App.UI.toast('ได้รับ ' + parts.join('  '), '🎁');
    }
    checkAchievements();
  }

  function levelUpCheck() {
    let need = D.expForLevel(save.level);
    while (save.exp >= need) {
      save.exp -= need;
      save.level++;
      App.Audio.play('unlock');
      App.UI.toast(`เลเวลอัป! ตอนนี้เลเวล ${save.level}`, '🎉');
      App.FX.confetti(window.innerWidth / 2, 60);
      unlockByLevel();
      need = D.expForLevel(save.level);
    }
  }

  /* ---------- ปลดล็อกตัวละครตามเลเวล ---------- */
  function unlockByLevel() {
    D.CHARACTERS.forEach((c) => {
      if (!c.secret && c.unlockLevel > 0 && save.level >= c.unlockLevel && !save.ownedChars.includes(c.id)) {
        save.ownedChars.push(c.id);
        App.UI.toast(`ปลดล็อกตัวละคร ${c.emoji} ${c.name}!`, '🔓');
      }
    });
    S.save();
  }

  /* =========================================================================
     Badge / Achievement
     ========================================================================= */
  function grantBadge(id) {
    if (save.badges[id]) return;
    const b = D.byId(D.BADGES, id); if (!b) return;
    save.badges[id] = true; S.save();
    App.Audio.play('unlock');
    App.UI.toast(`ได้ Badge: ${b.emoji} ${b.name}`, '🏅');
  }

  function checkAchievements() {
    D.ACHIEVEMENTS.forEach((a) => {
      if (!save.achievements[a.id] && a.check(save)) {
        save.achievements[a.id] = true; S.save();
        App.Audio.play('unlock');
        App.UI.toast(`สำเร็จ: ${a.emoji} ${a.name}`, '🏆');
        App.FX.celebrate();
      }
    });
    // badge ที่อิงสถิติสะสม
    if (save.stats.totalTyped >= 20) grantBadge('typist_novice');
    if (save.stats.totalClicks >= 100) grantBadge('mouse_king');
    if (save.stats.bestCombo >= 10) grantBadge('combo_master');
    if (save.stars >= 30) grantBadge('star_collector');
    if ((save.stats.coinsEver || 0) >= 500) grantBadge('coin_collector');
    if (save.stats.levelsCleared >= 10) grantBadge('all_clear');
  }

  /* =========================================================================
     Daily Challenge
     ========================================================================= */
  function ensureDaily() {
    const key = todayKey();
    if (!save.daily || save.daily.dateKey !== key) {
      // สุ่ม 3 ภารกิจจากวันปัจจุบัน (seed จากวันที่ให้ได้เหมือนกันทั้งวัน)
      const seed = key.split('-').reduce((a, b) => a + parseInt(b), 0);
      const pool = D.DAILY_POOL.slice();
      const picks = [];
      let s = seed;
      while (picks.length < 3 && pool.length) {
        s = (s * 9301 + 49297) % 233280;
        const i = Math.floor(s / 233280 * pool.length);
        picks.push(pool.splice(i, 1)[0]);
      }
      save.daily = { dateKey: key, tasks: picks.map((t) => ({ id: t.id, emoji: t.emoji, text: t.text, metric: t.metric, goal: t.goal, reward: t.reward, progress: 0, done: false, claimed: false })), };
      S.save();
    }
    return save.daily;
  }

  // อัปเดตความคืบหน้า daily จากผลการเล่น 1 รอบ
  function updateDaily(run) {
    const daily = ensureDaily();
    daily.tasks.forEach((t) => {
      if (t.done) return;
      let add = 0;
      switch (t.metric) {
        case 'clicks': add = run.clicks; break;
        case 'typed': add = run.typed; break;
        case 'clears': add = run.cleared ? 1 : 0; break;
        case 'coinsRun': add = run.coins; break;
        case 'combo': t.progress = Math.max(t.progress, run.bestCombo); add = 0; break;
        case 'perfectRun': add = (run.cleared && run.noMiss) ? 1 : 0; break;
      }
      if (t.metric !== 'combo') t.progress += add;
      if (t.progress >= t.goal) { t.done = true; }
    });
    S.save();
  }

  /* =========================================================================
     HUD
     ========================================================================= */
  let runState = null;  // สถานะรอบเล่นปัจจุบัน

  function refreshHUD() {
    document.getElementById('hudCoins').textContent = save.coins;
    if (runState) {
      document.getElementById('hudScore').textContent = runState.score;
      document.getElementById('hudHearts').innerHTML = App.UI.heartsHTML(runState.hearts, runState.maxHearts);
      const comboEl = document.getElementById('hudCombo');
      if (runState.combo >= 2) { comboEl.classList.remove('hidden'); comboEl.querySelector('b').textContent = 'x' + runState.multiplier; }
      else comboEl.classList.add('hidden');
    }
  }

  /* =========================================================================
     Router: เปลี่ยนหน้าจอ
     ========================================================================= */
  const Screens = {};
  function go(name, arg) {
    App.FX.clear();
    hud().classList.add('hidden');
    screensRoot().innerHTML = '';
    (Screens[name] || Screens.menu)(arg);
  }

  /* ---------- helper สร้าง topbar (ปุ่มกลับ + ชื่อ) ---------- */
  function topbar(title, backTo) {
    return el('.topbar', {}, [
      el('button.back-btn', { html: '⬅️ กลับ', onclick: () => { App.Audio.play('click'); go(backTo || 'menu'); } }),
      el('.screen-title', { text: title, style: { margin: '0' } }),
      el('div', { style: { width: '90px' } }),
    ]);
  }

  /* =========================================================================
     หน้าเมนูหลัก
     ========================================================================= */
  Screens.menu = function () {
    markPlayedToday();
    const scene = el('.screen#menu-scene');

    // ฉากหมู่บ้าน + แมวเดิน
    const village = el('.village', {}, [
      el('.cloud', { text: '☁️', style: { top: '8px', left: '10%' } }),
      el('.cloud', { text: '☁️', style: { top: '26px', left: '60%', animationDelay: '3s' } }),
      el('.hill'),
      el('.house', { text: '🏠', style: { left: '12%' } }),
      el('.house', { text: '🏡', style: { left: '70%' } }),
      el('.house', { text: '⛪', style: { left: '42%', fontSize: '46px' } }),
      el('.hero-cat', { text: D.getChar(save.selectedChar).emoji }),
    ]);
    // easter egg: แตะแมว 7 ครั้ง
    let catTaps = 0;
    village.querySelector('.hero-cat').addEventListener('click', () => {
      App.Audio.play('click');
      if (++catTaps >= 7) { catTaps = 0; triggerEasterEgg(); }
    });

    scene.appendChild(village);
    scene.appendChild(el('.game-logo', { html: '🎮 ผจญภัยฝึกเมาส์<br>และพิมพ์ไทย' }));
    scene.appendChild(el('.game-sub', { text: 'สนุกกับเมาส์และแป้นพิมพ์ไทย!' }));

    // แถบผู้เล่น (เลเวล/EXP/เหรียญ)
    const need = D.expForLevel(save.level);
    scene.appendChild(el('.player-strip', {}, [
      el('span.lvl-badge', { text: 'LV ' + save.level }),
      el('.exp-bar', {}, [ el('.exp-fill', { style: { width: Math.min(100, save.exp / need * 100) + '%' } }) ]),
      el('span', { text: `✨ ${save.exp}/${need}` }),
      el('span', { text: `🪙 ${save.coins}` }),
      el('span', { text: `⭐ ${save.stars}` }),
    ]));

    // เมนูปุ่ม
    const menu = el('.menu-grid');
    const btns = [
      ['▶ เริ่มเกม', 'green', () => startLevel(save.lastLevel || 1)],
      ['🎮 เลือกด่าน', 'purple', () => go('map')],
      ['🦖 ตัวละคร', 'pink', () => go('characters')],
      ['🛒 ร้านค้า', 'yellow', () => go('shop')],
      ['🏆 ความสำเร็จ', 'purple', () => go('achievements')],
      ['🎖 Badge', 'green', () => go('badges')],
      ['📅 ภารกิจวันนี้', 'pink', () => go('daily')],
      ['⚙ ตั้งค่า', 'gray', () => go('settings')],
      ['📖 วิธีเล่น', 'yellow', () => go('howto')],
    ];
    btns.forEach(([label, cls, fn]) => {
      const b = el('button.btn.' + cls, { text: label });
      b.addEventListener('click', () => { App.Audio.play('click'); App.Audio.ensure(); fn(); });
      menu.appendChild(b);
    });
    scene.appendChild(menu);
    screensRoot().appendChild(scene);

    App.Audio.startMusic();
    refreshHUD();
  };

  /* =========================================================================
     หน้าแผนที่ผจญภัย
     ========================================================================= */
  Screens.map = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('🗺️ แผนที่ผจญภัย', 'menu'));
    const wrap = el('.map-wrap');
    const path = el('.map-path');

    // วาดเส้นทางเชื่อมด่านด้วย SVG (ใช้พิกัดเปอร์เซ็นต์ ไม่ต้องพึ่ง timing/px)
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    for (let i = 0; i < D.LEVELS.length - 1; i++) {
      const a = D.LEVELS[i].pos, b = D.LEVELS[i + 1].pos;
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', a[0]); line.setAttribute('y1', a[1]);
      line.setAttribute('x2', b[0]); line.setAttribute('y2', b[1]);
      line.setAttribute('stroke', '#ffffff');
      line.setAttribute('stroke-width', '6');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-dasharray', '2 10');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      line.setAttribute('opacity', '0.9');
      svg.appendChild(line);
    }
    path.appendChild(svg);   // วางก่อน node เพื่อให้อยู่ด้านหลัง

    D.LEVELS.forEach((lv) => {
      const rec = save.levels[lv.id] || { unlocked: false, stars: 0 };
      const unlocked = rec.unlocked;
      const isCurrent = unlocked && rec.stars === 0;
      const node = el('button.map-node' + (unlocked ? '' : '.locked') + (isCurrent ? '.current' : ''), {
        style: { left: lv.pos[0] + '%', top: lv.pos[1] + '%', background: unlocked ? lv.color : '' },
        text: lv.emoji,
      }, );
      node.appendChild(el('.node-num', { text: lv.id }));
      node.appendChild(el('.node-stars', { text: unlocked ? '⭐'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '🔒' }));
      node.appendChild(el('.map-name', { text: lv.name }));
      node.addEventListener('click', () => {
        App.Audio.play('click');
        if (unlocked) startLevel(lv.id);
        else App.UI.toast('ด่านนี้ยังล็อกอยู่ ผ่านด่านก่อนหน้าก่อนนะ', '🔒');
      });
      path.appendChild(node);
    });
    wrap.appendChild(path);
    scr.appendChild(wrap);
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     หน้าเลือกตัวละคร
     ========================================================================= */
  Screens.characters = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('🦖 ตัวละคร', 'menu'));
    const grid = el('.grid');
    D.CHARACTERS.forEach((c) => {
      const owned = save.ownedChars.includes(c.id);
      if (c.secret && !owned) return; // ตัวลับซ่อนจนกว่าจะปลด
      const tile = el('.tile' + (owned ? '.selectable' : '.locked') + (save.selectedChar === c.id ? '.selected' : ''), {}, [
        el('span.emoji', { text: c.emoji }),
        el('.tile-name', { text: c.name }),
        el('.tile-desc', { text: owned ? (save.selectedChar === c.id ? 'กำลังใช้' : 'แตะเพื่อเลือก') : (c.unlockLevel < 900 ? `ปลดที่เลเวล ${c.unlockLevel}` : 'ตัวละครลับ') }),
      ]);
      if (!owned) tile.appendChild(el('.lock-tag', { text: '🔒' }));
      if (owned) tile.addEventListener('click', () => {
        save.selectedChar = c.id; S.save(); App.Audio.play('coin');
        App.FX.emojiBurst(window.innerWidth / 2, window.innerHeight / 2, c.emoji);
        go('characters');
      });
      grid.appendChild(tile);
    });
    scr.appendChild(grid);
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     หน้าร้านค้า
     ========================================================================= */
  Screens.shop = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('🛒 ร้านค้า', 'menu'));
    scr.appendChild(el('.player-strip', {}, [ el('span', { text: `🪙 มีเหรียญ: ${save.coins}` }) ]));
    const grid = el('.grid');
    D.SHOP_ITEMS.forEach((it) => {
      const owned = save.ownedItems.includes(it.id);
      const equipped = save.equipped[it.type] === it.id;
      const tile = el('.tile.selectable' + (equipped ? '.selected' : ''), {}, [
        el('span.emoji', { text: it.emoji }),
        el('.tile-name', { text: it.name }),
        el('.tile-desc', { text: it.type }),
        owned ? el('.owned-tag', { text: equipped ? '✔ ใส่อยู่' : 'แตะเพื่อใส่' }) : el('.price', { text: `🪙 ${it.price}` }),
      ]);
      tile.addEventListener('click', () => {
        if (!owned) {
          if (save.coins >= it.price) {
            save.coins -= it.price; save.ownedItems.push(it.id); S.save();
            App.Audio.play('coin'); App.FX.coinBurst(window.innerWidth / 2, window.innerHeight / 2);
            App.UI.toast(`ซื้อ ${it.emoji} ${it.name} แล้ว!`, '🛍️');
            go('shop');
          } else { App.Audio.play('wrong'); App.UI.toast('เหรียญไม่พอ ไปเล่นเก็บเหรียญก่อนนะ', '😅'); }
        } else {
          save.equipped[it.type] = equipped ? null : it.id; S.save(); App.Audio.play('click'); go('shop');
        }
      });
      grid.appendChild(tile);
    });
    scr.appendChild(grid);
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     หน้า Badge
     ========================================================================= */
  Screens.badges = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('🎖 Badge', 'menu'));
    const got = Object.keys(save.badges).length;
    scr.appendChild(el('.player-strip', {}, [ el('span', { text: `ได้แล้ว ${got}/${D.BADGES.length}` }) ]));
    const grid = el('.grid');
    D.BADGES.forEach((b) => {
      const earned = !!save.badges[b.id];
      grid.appendChild(el('.tile' + (earned ? '.badge-earned' : '.locked'), {}, [
        el('span.emoji', { text: earned ? b.emoji : '🔒' }),
        el('.tile-name', { text: b.name }),
        el('.tile-desc', { text: b.desc }),
      ]));
    });
    scr.appendChild(grid);
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     หน้า Achievement
     ========================================================================= */
  Screens.achievements = function () {
    checkAchievements();
    const scr = el('.screen');
    scr.appendChild(topbar('🏆 ความสำเร็จ', 'menu'));
    const grid = el('.grid');
    D.ACHIEVEMENTS.forEach((a) => {
      const earned = !!save.achievements[a.id];
      grid.appendChild(el('.tile' + (earned ? '.badge-earned' : '.locked'), {}, [
        el('span.emoji', { text: earned ? a.emoji : '🔒' }),
        el('.tile-name', { text: a.name }),
        el('.tile-desc', { text: earned ? 'สำเร็จแล้ว!' : 'ยังไม่สำเร็จ' }),
      ]));
    });
    // สถิติสรุป
    scr.appendChild(grid);
    scr.appendChild(el('.card', { style: { marginTop: '10px', maxWidth: '520px', width: '100%' } }, [
      el('div', { html: `👆 คลิกทั้งหมด: <b>${save.stats.totalClicks}</b>` }),
      el('div', { html: `⌨️ พิมพ์ทั้งหมด: <b>${save.stats.totalTyped}</b>` }),
      el('div', { html: `🔥 คอมโบสูงสุด: <b>x${save.stats.bestCombo}</b>` }),
      el('div', { html: `📅 วันที่เล่น: <b>${save.stats.daysPlayed.length}</b>` }),
    ]));
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     หน้า Daily Challenge
     ========================================================================= */
  Screens.daily = function () {
    const daily = ensureDaily();
    const scr = el('.screen');
    scr.appendChild(topbar('📅 ภารกิจวันนี้', 'menu'));
    const list = el('div', { style: { width: '100%', maxWidth: '520px', display: 'flex', flexDirection: 'column', gap: '12px' } });
    daily.tasks.forEach((t) => {
      const pct = Math.min(100, t.progress / t.goal * 100);
      const row = el('.card', {}, [
        el('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: '800', marginBottom: '6px' }, html: `<span>${t.emoji} ${t.text}</span><span>${Math.min(t.progress, t.goal)}/${t.goal}</span>` }),
        el('.exp-bar', { style: { width: '100%' } }, [ el('.exp-fill', { style: { width: pct + '%', background: t.done ? '#5fbf6f' : '' } }) ]),
        el('div', { style: { marginTop: '8px', fontWeight: '800', color: t.done ? '#5fbf6f' : '#6b6b8a' }, text: t.done ? (t.claimed ? '✔ รับรางวัลแล้ว' : '🎁 พร้อมรับรางวัล!') : `รางวัล: ${rewardText(t.reward)}` }),
      ]);
      if (t.done && !t.claimed) {
        const b = el('button.btn.green.small', { text: '🎁 รับรางวัล', style: { marginTop: '8px' } });
        b.addEventListener('click', () => { t.claimed = true; applyReward(t.reward); App.FX.celebrate(); go('daily'); });
        row.appendChild(b);
      }
      list.appendChild(row);
    });
    scr.appendChild(list);
    screensRoot().appendChild(scr);
  };
  function rewardText(r) { const p = []; if (r.coins) p.push(`${r.coins}🪙`); if (r.exp) p.push(`${r.exp}✨`); if (r.stars) p.push(`${r.stars}⭐`); return p.join(' '); }

  /* =========================================================================
     หน้าตั้งค่า
     ========================================================================= */
  Screens.settings = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('⚙ ตั้งค่า', 'menu'));
    const list = el('.settings-list');

    const toggle = (label, key, onChange) => {
      const input = el('input', { type: 'checkbox' });
      input.checked = save.settings[key];
      input.addEventListener('change', () => { save.settings[key] = input.checked; S.save(); App.Audio.refresh(); updateMuteIcon(); if (onChange) onChange(); });
      return el('.setting-row', {}, [ el('span', { text: label }), el('label.switch', {}, [ input, el('span.slider') ]) ]);
    };
    list.appendChild(toggle('🔊 เสียงเอฟเฟกต์', 'sound'));
    list.appendChild(toggle('🎵 เพลงพื้นหลัง', 'music'));

    // ความยาก
    const seg = el('.seg');
    ['easy', 'normal', 'hard'].forEach((d) => {
      const labels = { easy: 'ง่าย', normal: 'ปกติ', hard: 'ยาก' };
      const b = el('button' + (save.settings.difficulty === d ? '.on' : ''), { text: labels[d] });
      b.addEventListener('click', () => { save.settings.difficulty = d; S.save(); App.Audio.play('click'); go('settings'); });
      seg.appendChild(b);
    });
    list.appendChild(el('.setting-row', {}, [ el('span', { text: '🎚️ ความยาก' }), seg ]));

    // รีเซ็ต
    const resetBtn = el('button.btn.pink.small', { text: '🗑️ เริ่มเกมใหม่ทั้งหมด' });
    resetBtn.addEventListener('click', () => confirmReset());
    list.appendChild(el('.setting-row', {}, [ el('span', { text: '♻️ ล้างข้อมูล' }), resetBtn ]));

    scr.appendChild(list);
    screensRoot().appendChild(scr);
  };

  function confirmReset() {
    App.UI.showModal(el('.modal', {}, [
      el('.big-emoji', { text: '⚠️' }),
      el('h2', { text: 'เริ่มใหม่ทั้งหมด?' }),
      el('p', { text: 'ข้อมูลทั้งหมด (เหรียญ ดาว ตัวละคร) จะถูกลบ', style: { color: '#6b6b8a', margin: '8px 0' } }),
      el('.modal-actions', {}, [
        (() => { const b = el('button.btn.gray.small', { text: 'ยกเลิก' }); b.addEventListener('click', App.UI.closeModal); return b; })(),
        (() => { const b = el('button.btn.pink.small', { text: 'ลบเลย' }); b.addEventListener('click', () => { save = S.reset(); App.UI.closeModal(); go('menu'); }); return b; })(),
      ]),
    ]));
  }

  /* =========================================================================
     หน้าวิธีเล่น
     ========================================================================= */
  Screens.howto = function () {
    const scr = el('.screen');
    scr.appendChild(topbar('📖 วิธีเล่น', 'menu'));
    scr.appendChild(el('.card.howto', {}, [
      el('h3', { text: '🎯 เป้าหมาย' }),
      el('div', { text: 'ฝึกใช้เมาส์และพิมพ์ภาษาไทยให้เก่งขึ้น ผ่านด่านทั้ง 10 ด่านในแผนที่ผจญภัย!' }),
      el('h3', { text: '❤️ หัวใจ' }),
      el('div', { text: 'มีหัวใจ 3 ดวง ถ้าทำผิดหรือชนสิ่งกีดขวางจะเสียหัวใจ หมดหัวใจต้องเล่นใหม่' }),
      el('h3', { text: '🔥 คอมโบ' }),
      el('div', { text: 'ทำถูกต่อเนื่องเพื่อสะสมคอมโบ ยิ่งคอมโบสูง คะแนนยิ่งคูณเพิ่ม (x2, x3, x5)' }),
      el('h3', { text: '🖱️ เมาส์' }),
      el('div', { text: 'คลิกผีเสื้อ ฟองอากาศ หรือลากของเล่นเข้าตะกร้า' }),
      el('h3', { text: '⌨️ พิมพ์' }),
      el('div', { text: 'แตะปุ่มตัวอักษรบนจอ หรือกดคีย์บอร์ดจริง เพื่อพิมพ์ตัวอักษร/คำ/ประโยค' }),
      el('h3', { text: '⭐ ดาวและเหรียญ' }),
      el('div', { text: 'ทำคะแนนให้สูงเพื่อรับดาว (สูงสุด 3 ดาว/ด่าน) และเก็บเหรียญไปซื้อของในร้านค้า' }),
      el('h3', { text: '🥚 ความลับ' }),
      el('div', { text: 'มี Easter Egg ซ่อนอยู่ในเกม ลองแตะตัวละครในหน้าแรกหลาย ๆ ครั้งดูสิ!' }),
    ]));
    screensRoot().appendChild(scr);
  };

  /* =========================================================================
     ===============   ENGINE เล่นด่าน   ===============
     ========================================================================= */
  let loopHandle = null;
  let updaters = [];
  let cleanups = [];
  let paused = false;

  function startLevel(levelId) {
    const level = D.getLevel(levelId);
    if (!level) return;
    App.Audio.ensure(); App.Audio.startMusic();

    // เตรียมสถานะรอบเล่น
    runState = {
      levelId, score: 0, coins: 0, hearts: 3, maxHearts: 3,
      combo: 0, multiplier: 1, bestCombo: 0, clicks: 0, typed: 0,
      noMiss: true, ended: false, startTime: Date.now(),
      goals: { s2: 200, s3: 350 },
      timer: null, timerLeft: 0,
    };
    updaters = []; cleanups = []; paused = false;

    // สร้างหน้าจอเล่น
    screensRoot().innerHTML = '';
    const scr = el('.screen', { style: { padding: '0' } });
    const pf = el('#playfield');
    scr.appendChild(pf);
    screensRoot().appendChild(scr);

    // HUD
    hud().classList.remove('hidden');
    document.getElementById('hudTimerWrap').classList.add('hidden');
    document.getElementById('hudCombo').classList.add('hidden');
    refreshHUD();

    // สุ่ม easter egg ตกแต่งตอนเริ่ม
    maybeRandomEvent();

    // ===== สร้าง engine object =====
    const engine = makeEngine(pf, level);

    // เรียกด่าน
    const fn = App.Levels[level.type];
    if (!fn) { console.error('ไม่พบด่าน', level.type); return; }
    fn(engine);

    // เริ่มลูป
    startLoop();
  }

  function makeEngine(pf, level) {
    const rand = (a, b) => a + Math.random() * (b - a);
    const engine = {
      playfield: pf,
      difficulty: save.settings.difficulty,
      level,
      el,
      W: () => pf.clientWidth || window.innerWidth,
      H: () => pf.clientHeight || (window.innerHeight - 70),
      rand,
      randi: (a, b) => Math.floor(rand(a, b + 1)),
      pick: (arr) => arr[(Math.random() * arr.length) | 0],
      onUpdate: (fn) => updaters.push(fn),
      _off: (fn) => { const i = updaters.indexOf(fn); if (i >= 0) updaters.splice(i, 1); },
      onCleanup: (fn) => cleanups.push(fn),
      setGoals: (g) => { runState.goals = g; },
      countClick: (n) => { runState.clicks += n; save.stats.totalClicks += n; },
      countTyped: (n) => { runState.typed += n; save.stats.totalTyped += n; },
      addCoins: (n, x, y) => {
        runState.coins += n; save.coins += n; save.stats.coinsEver = (save.stats.coinsEver || 0) + n;
        if (x != null) App.UI.floatScore(pf, x, y, '+' + n + '🪙', '#ffa94d');
        App.Audio.play('coin'); refreshHUD();
      },
      breakCombo: () => { runState.combo = 0; runState.multiplier = 1; refreshHUD(); },
      score: (points, x, y, opts) => {
        opts = opts || {};
        const base = opts.points != null ? opts.points : points;
        runState.combo++;
        if (runState.combo > runState.bestCombo) runState.bestCombo = runState.combo;
        if (runState.combo > save.stats.bestCombo) save.stats.bestCombo = runState.combo;
        // ระดับตัวคูณตามคอมโบ
        runState.multiplier = runState.combo >= 10 ? 5 : runState.combo >= 7 ? 3 : runState.combo >= 4 ? 2 : 1;
        const gained = opts.raw ? base : base * runState.multiplier;
        runState.score += gained;
        if (x != null) App.UI.floatScore(pf, x, y, '+' + gained, '#7c5cf0');
        if (runState.combo === 4 || runState.combo === 7 || runState.combo === 10) App.Audio.play('combo');
        refreshHUD();
      },
      loseHeart: (x, y) => {
        runState.hearts--; runState.noMiss = false;
        runState.combo = 0; runState.multiplier = 1;
        App.Audio.play('hurt');
        if (x != null) { App.FX.emojiBurst(x, y, '💔'); }
        // สั่นจอ
        document.getElementById('app').animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 180 });
        refreshHUD();
        if (runState.hearts <= 0) { endLevel(false); return true; }
        return false;
      },
      setTimer: (sec, onEnd) => {
        runState.timerLeft = sec; runState._onTimerEnd = onEnd;
        const wrap = document.getElementById('hudTimerWrap');
        wrap.classList.remove('hidden');
        document.getElementById('hudTimer').textContent = sec;
        runState.timer = setInterval(() => {
          if (paused) return;
          runState.timerLeft--;
          document.getElementById('hudTimer').textContent = Math.max(0, runState.timerLeft);
          if (runState.timerLeft <= 0) { clearInterval(runState.timer); runState.timer = null; if (runState._onTimerEnd) runState._onTimerEnd(); }
        }, 1000);
      },
      win: () => endLevel(true),
      lose: () => endLevel(false),
      toast: App.UI.toast,
    };
    return engine;
  }

  /* ---------- ลูปหลัก (RAF) ---------- */
  let lastTs = 0;
  function startLoop() {
    lastTs = performance.now();
    const step = (ts) => {
      const dt = Math.min(50, ts - lastTs); lastTs = ts;
      if (!paused) { for (let i = 0; i < updaters.length; i++) { try { updaters[i](dt); } catch (e) { console.error(e); } } }
      loopHandle = requestAnimationFrame(step);
    };
    loopHandle = requestAnimationFrame(step);
  }
  function stopLoop() { if (loopHandle) cancelAnimationFrame(loopHandle); loopHandle = null; }

  /* ---------- จบด่าน ---------- */
  function endLevel(success) {
    if (runState.ended) return; runState.ended = true;
    stopLoop();
    if (runState.timer) { clearInterval(runState.timer); runState.timer = null; }
    cleanups.forEach((c) => { try { c(); } catch (e) {} });
    updaters = []; cleanups = [];

    // เวลาเล่นสะสม
    save.stats.totalPlaySeconds += Math.round((Date.now() - runState.startTime) / 1000);

    // อัปเดต daily
    updateDaily({ clicks: runState.clicks, typed: runState.typed, coins: runState.coins, bestCombo: runState.bestCombo, cleared: success, noMiss: runState.noMiss });

    let starsEarned = 0;
    if (success) {
      // คำนวณดาว
      starsEarned = 1;
      if (runState.score >= runState.goals.s2) starsEarned = 2;
      if (runState.score >= runState.goals.s3) starsEarned = 3;
      commitLevelClear(runState.levelId, starsEarned, runState.score, runState.noMiss, runState.bestCombo);
    }
    S.save();
    checkAchievements();
    showResult(success, starsEarned);
  }

  /* ---------- บันทึกผลผ่านด่าน + ปลดด่านถัดไป ---------- */
  function commitLevelClear(levelId, stars, score, noMiss, bestCombo) {
    const rec = save.levels[levelId] || { unlocked: true, stars: 0, best: 0 };
    rec.unlocked = true;
    rec.stars = Math.max(rec.stars, stars);
    rec.best = Math.max(rec.best, score);
    save.levels[levelId] = rec;
    // ปลดด่านถัดไป
    const next = D.getLevel(levelId + 1);
    if (next) { save.levels[next.id] = save.levels[next.id] || { unlocked: false, stars: 0, best: 0 }; save.levels[next.id].unlocked = true; }
    save.lastLevel = Math.min(10, levelId + 1);
    // ดาวรวม = ผลรวมดาวที่ดีที่สุดของแต่ละด่าน
    save.stars = D.LEVELS.reduce((sum, lv) => sum + ((save.levels[lv.id] && save.levels[lv.id].stars) || 0), 0);
    // จำนวนด่านที่เคลียร์
    save.stats.levelsCleared = D.LEVELS.filter((lv) => save.levels[lv.id] && save.levels[lv.id].stars > 0).length;

    // รางวัลเหรียญ/EXP
    applyReward({ coins: 20 + stars * 10, exp: 30 + stars * 15 }, { silent: true });

    // badge
    if (stars >= 3) grantBadge('perfect');
    if (noMiss) grantBadge('no_miss');
    if (bestCombo >= 10) grantBadge('combo_master');
    const lvType = D.getLevel(levelId).type;
    if (['keyboardHero', 'typeWords', 'typeSentence', 'treasureRun'].includes(lvType) && bestCombo >= 5) grantBadge('lightning');
  }

  /* ---------- หน้าต่างผลด่าน ---------- */
  function showResult(success, stars) {
    const charEmoji = D.getChar(save.selectedChar).emoji;
    if (success) { App.Audio.play('win'); App.FX.celebrate(); }
    else App.Audio.play('lose');

    const modal = el('.modal', {}, [
      el('.big-emoji', { text: success ? '🎉' : '😵' }),
      el('h2', { text: success ? 'ผ่านด่าน!' : 'หัวใจหมดแล้ว' }),
      success ? el('.stars-earned', { text: '⭐'.repeat(stars) + '☆'.repeat(3 - stars) }) : el('div', { text: `${charEmoji} ลองอีกครั้งนะ!`, style: { fontSize: '20px', margin: '8px' } }),
      el('.result-row', {}, [
        el('.stat', { html: `⭐<br>${runState.score}` }),
        el('.stat', { html: `🪙<br>${runState.coins}` }),
        el('.stat', { html: `🔥<br>x${runState.bestCombo}` }),
      ]),
    ]);

    const actions = el('.modal-actions');
    if (success) {
      const wheelBtn = el('button.btn.yellow.small', { text: '🎡 วงล้อโชคดี' });
      wheelBtn.addEventListener('click', () => {
        save.stats.wheelSpins++;
        App.UI.showModal(App.UI.luckyWheel((reward, label) => {
          applyReward(reward);
          App.UI.toast('วงล้อให้ ' + label + '!', '🎉');
          setTimeout(() => showResult(success, stars), 1200);
        }));
      });
      actions.appendChild(wheelBtn);
      const nextLv = D.getLevel(runState.levelId + 1);
      if (nextLv && save.levels[nextLv.id] && save.levels[nextLv.id].unlocked) {
        const nb = el('button.btn.green.small', { text: '➡️ ด่านต่อไป' });
        nb.addEventListener('click', () => { App.UI.closeModal(); startLevel(nextLv.id); });
        actions.appendChild(nb);
      }
    } else {
      const retry = el('button.btn.green.small', { text: '🔄 เล่นใหม่' });
      retry.addEventListener('click', () => { App.UI.closeModal(); startLevel(runState.levelId); });
      actions.appendChild(retry);
    }
    const mapBtn = el('button.btn.purple.small', { text: '🗺️ แผนที่' });
    mapBtn.addEventListener('click', () => { App.UI.closeModal(); go('map'); });
    actions.appendChild(mapBtn);
    const menuBtn = el('button.btn.gray.small', { text: '🏠 เมนู' });
    menuBtn.addEventListener('click', () => { App.UI.closeModal(); go('menu'); });
    actions.appendChild(menuBtn);

    modal.appendChild(actions);
    App.UI.showModal(modal);
  }

  /* =========================================================================
     Easter Egg & Random Events
     ========================================================================= */
  function maybeRandomEvent() {
    const r = Math.random();
    if (r < 0.10) { setTimeout(() => App.FX.rainbow(), 400); }
    else if (r < 0.18) { setTimeout(() => App.FX.meteorShower(), 400); }
    else if (r < 0.24) { setTimeout(() => App.Audio.play('funny'), 600); }
  }

  function triggerEasterEgg() {
    save.stats.easterEggsFound = (save.stats.easterEggsFound || 0) + 1;
    grantBadge('explorer');
    App.Audio.play('magic');
    App.FX.rainbow(); App.FX.meteorShower();
    App.FX.celebrate();
    // ปลดตัวละครลับ + ให้เหรียญ
    let msg = 'เจอความลับ! ';
    if (!save.ownedChars.includes('dragon')) { save.ownedChars.push('dragon'); msg += 'ปลดล็อก 🐲 มังกรลับ! '; }
    applyReward({ coins: 50, exp: 30 }, { silent: true });
    msg += '+50🪙';
    S.save();
    App.UI.toast(msg, '🥚');
  }

  /* =========================================================================
     ปุ่ม pause / mute
     ========================================================================= */
  function setupGlobalButtons() {
    // Mute
    updateMuteIcon();
    document.getElementById('btnMute').addEventListener('click', () => {
      const on = !(save.settings.sound || save.settings.music);
      save.settings.sound = on; save.settings.music = on;
      S.save(); App.Audio.refresh(); updateMuteIcon();
      if (on) App.Audio.play('click');
    });
    // Pause
    document.getElementById('btnPause').addEventListener('click', () => {
      if (runState && !runState.ended) togglePause();
    });
  }
  function updateMuteIcon() {
    const on = save.settings.sound || save.settings.music;
    document.getElementById('btnMute').textContent = on ? '🔊' : '🔇';
  }
  function togglePause() {
    paused = !paused;
    if (paused) {
      App.UI.showModal(el('.modal', {}, [
        el('.big-emoji', { text: '⏸' }),
        el('h2', { text: 'พักเกม' }),
        el('.modal-actions', {}, [
          (() => { const b = el('button.btn.green.small', { text: '▶ เล่นต่อ' }); b.addEventListener('click', () => { App.UI.closeModal(); paused = false; lastTs = performance.now(); }); return b; })(),
          (() => { const b = el('button.btn.purple.small', { text: '🗺️ แผนที่' }); b.addEventListener('click', () => { App.UI.closeModal(); runState.ended = true; stopLoop(); if (runState.timer) clearInterval(runState.timer); cleanups.forEach((c) => { try { c(); } catch (e) {} }); go('map'); }); return b; })(),
          (() => { const b = el('button.btn.gray.small', { text: '🏠 เมนู' }); b.addEventListener('click', () => { App.UI.closeModal(); runState.ended = true; stopLoop(); if (runState.timer) clearInterval(runState.timer); cleanups.forEach((c) => { try { c(); } catch (e) {} }); go('menu'); }); return b; })(),
        ]),
      ]));
    }
  }

  /* =========================================================================
     เริ่มระบบ
     ========================================================================= */
  function boot() {
    App.FX.init();
    setupGlobalButtons();
    unlockByLevel();
    ensureDaily();
    // ปลดเสียงเมื่อผู้ใช้แตะครั้งแรก
    const unlockAudio = () => { App.Audio.ensure(); if (save.settings.music) App.Audio.startMusic(); window.removeEventListener('pointerdown', unlockAudio); };
    window.addEventListener('pointerdown', unlockAudio);
    go('menu');
  }

  // เปิดให้ debug จาก console ได้ (ใช้ตอนพัฒนา/ทดสอบ ไม่กระทบการเล่นจริง)
  App.Game = {
    go, startLevel,
    get save() { return save; },
    get run() { return runState; },
    _pump: (dt, times) => { times = times || 1; for (let k = 0; k < times; k++) for (let i = 0; i < updaters.length; i++) { try { updaters[i](dt); } catch (e) { console.error(e); } } },
    _updaters: () => updaters.length,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
