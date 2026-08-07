/* =========================================================================
   storage.js — ระบบบันทึกเกมด้วย LocalStorage
   -------------------------------------------------------------------------
   เก็บทุกอย่างไว้ในคีย์เดียว (JSON) เพื่อโหลด/เซฟง่าย และรองรับการเพิ่มฟิลด์
   ใหม่ในอนาคตโดยไม่พังของเก่า (merge กับค่า default เสมอ)
   ========================================================================= */
window.App = window.App || {};

App.Storage = (function () {
  'use strict';

  const KEY = 'thai_mouse_adventure_save_v1';

  /* ---------- ค่าเริ่มต้นของเซฟใหม่ ---------- */
  function defaultSave() {
    return {
      version: 1,
      createdAt: Date.now(),
      // ทรัพยากรผู้เล่น
      coins: 0,
      stars: 0,            // ดาวรวมทั้งหมดที่ได้
      exp: 0,
      level: 1,
      // ความก้าวหน้าด่าน: levelId -> { unlocked, stars(0-3), best }
      levels: { 1: { unlocked: true, stars: 0, best: 0 } },
      // ตัวละคร
      selectedChar: 'cat',
      ownedChars: ['cat'],
      // ไอเทมร้านค้าที่ครอบครอง (id)
      ownedItems: [],
      equipped: { hat: null, bg: null, effect: null, shoe: null, wing: null },
      // badge / achievement ที่ได้ (id -> true)
      badges: {},
      achievements: {},
      // สถิติสะสม (ใช้ปลด achievement)
      stats: {
        totalClicks: 0,
        totalTyped: 0,
        totalPlaySeconds: 0,
        bestCombo: 0,
        levelsCleared: 0,
        perfectStages: 0,
        daysPlayed: [],       // เก็บ "YYYY-M-D" ไม่ซ้ำ
        wheelSpins: 0,
        easterEggsFound: 0,
      },
      // Daily challenge ของวันนี้
      daily: null,           // { dateKey, tasks:[...], claimed:false }
      // ตั้งค่า
      settings: { sound: true, music: true, difficulty: 'normal' },
      lastLevel: 1,
    };
  }

  let cache = null;

  /* ---------- โหลดเซฟ (merge กับ default กันฟิลด์หาย) ---------- */
  function load() {
    if (cache) return cache;
    let data;
    try {
      const raw = localStorage.getItem(KEY);
      data = raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('โหลดเซฟไม่สำเร็จ, เริ่มใหม่', e);
      data = null;
    }
    cache = deepMerge(defaultSave(), data || {});
    return cache;
  }

  /* ---------- เขียนเซฟลง LocalStorage ---------- */
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch (e) {
      console.warn('บันทึกไม่สำเร็จ (LocalStorage เต็ม?)', e);
    }
  }

  /* ---------- ล้างเซฟ (รีเซ็ตเกม) ---------- */
  function reset() {
    cache = defaultSave();
    save();
    return cache;
  }

  /* ---------- helper: รวม object แบบลึก (default เป็นโครง) ---------- */
  function deepMerge(base, extra) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const k in extra) {
      if (!Object.prototype.hasOwnProperty.call(extra, k)) continue;
      const bv = base[k], ev = extra[k];
      if (bv && typeof bv === 'object' && !Array.isArray(bv) &&
          ev && typeof ev === 'object' && !Array.isArray(ev)) {
        out[k] = deepMerge(bv, ev);
      } else if (ev !== undefined) {
        out[k] = ev;
      }
    }
    return out;
  }

  return { load, save, reset, defaultSave };
})();
