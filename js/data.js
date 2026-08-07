/* =========================================================================
   data.js — ข้อมูล/คอนฟิกทั้งหมดของเกม (แก้ตรงนี้เพื่อเพิ่มเนื้อหา)
   -------------------------------------------------------------------------
   ทุกอย่างเป็น data-driven: เพิ่มตัวละคร/ด่าน/คำ/ไอเทม/badge ได้โดยเพิ่ม
   ออบเจกต์ในลิสต์ด้านล่าง ไม่ต้องแก้ logic
   ========================================================================= */
window.App = window.App || {};

App.Data = (function () {
  'use strict';

  /* ---------- ตัวละคร ---------- */
  // unlockLevel = เลเวลผู้เล่นที่ต้องถึงเพื่อปลด (0 = มีตั้งแต่แรก / ซื้อในร้าน)
  const CHARACTERS = [
    { id: 'cat',      emoji: '🐱', name: 'แมวน้อย',   unlockLevel: 0 },
    { id: 'rabbit',   emoji: '🐰', name: 'กระต่าย',   unlockLevel: 2 },
    { id: 'panda',    emoji: '🐼', name: 'หมีแพนด้า', unlockLevel: 3 },
    { id: 'fox',      emoji: '🦊', name: 'จิ้งจอก',   unlockLevel: 4 },
    { id: 'tiger',    emoji: '🐯', name: 'เสือ',      unlockLevel: 5 },
    { id: 'dino',     emoji: '🦖', name: 'ไดโนเสาร์', unlockLevel: 6 },
    { id: 'penguin',  emoji: '🐧', name: 'เพนกวิน',   unlockLevel: 7 },
    { id: 'koala',    emoji: '🐨', name: 'โคอาลา',    unlockLevel: 8 },
    { id: 'unicorn',  emoji: '🦄', name: 'ยูนิคอร์น', unlockLevel: 10 },
    // ตัวละครลับ (จาก easter egg เท่านั้น)
    { id: 'dragon',   emoji: '🐲', name: 'มังกรลับ',  unlockLevel: 999, secret: true },
  ];

  /* ---------- คำศัพท์ไทย (ป.1-3) เพิ่มได้ตามต้องการ ---------- */
  const THAI_CONSONANTS = ['ก','ข','ค','ง','จ','ฉ','ช','ซ','ญ','ด','ต','ท','น','บ','ป','ผ','ฝ','พ','ฟ','ม','ย','ร','ล','ว','ส','ห','อ'];

  const WORDS = ['แมว','หมา','ปลา','นก','บ้าน','ต้นไม้','ดอกไม้','ผลไม้','โรงเรียน','ครู',
                 'เพื่อน','แม่','พ่อ','ข้าว','น้ำ','ไก่','เป็ด','ช้าง','ม้า','ลิง',
                 'ดาว','พระอาทิตย์','เมฆ','ฝน','ภูเขา','ทะเล','รถ','เรือ','ของเล่น','หนังสือ'];

  const SENTENCES = ['แมวกินปลา','ฉันไปโรงเรียน','แม่รักลูก','นกบินบนฟ้า','เด็กเล่นกับเพื่อน',
                     'ปลาว่ายในน้ำ','ดอกไม้สวยงาม','เรากินข้าวด้วยกัน'];

  /* ---------- ไอเทมร้านค้า ---------- */
  const SHOP_ITEMS = [
    { id: 'hat_crown',  emoji: '👑', name: 'มงกุฎ',    type: 'hat',    price: 60 },
    { id: 'hat_party',  emoji: '🎩', name: 'หมวกสูง',  type: 'hat',    price: 40 },
    { id: 'hat_cap',    emoji: '🧢', name: 'หมวกแก๊ป', type: 'hat',    price: 30 },
    { id: 'wing_angel', emoji: '🕊️', name: 'ปีกนก',    type: 'wing',   price: 80 },
    { id: 'wing_fairy', emoji: '🦋', name: 'ปีกผีเสื้อ',type: 'wing',   price: 90 },
    { id: 'shoe_boot',  emoji: '👢', name: 'รองเท้าบูท',type: 'shoe',   price: 50 },
    { id: 'shoe_run',   emoji: '👟', name: 'รองเท้าวิ่ง',type: 'shoe',  price: 45 },
    { id: 'fx_sparkle', emoji: '✨', name: 'ประกายดาว', type: 'effect', price: 70 },
    { id: 'fx_fire',    emoji: '🔥', name: 'เปลวไฟ',    type: 'effect', price: 75 },
    { id: 'bg_beach',   emoji: '🏖️', name: 'พื้นหลังทะเล',type: 'bg',   price: 55 },
    { id: 'bg_space',   emoji: '🌌', name: 'พื้นหลังอวกาศ',type: 'bg',  price: 65 },
    { id: 'sound_pack', emoji: '🎵', name: 'เสียงพิเศษ', type: 'sound',  price: 40 },
  ];

  /* ---------- Badge (ได้จากการเล่นเก่ง) ---------- */
  const BADGES = [
    { id: 'typist_novice', emoji: '✍️', name: 'นักพิมพ์มือใหม่', desc: 'พิมพ์ถูก 20 ตัวแรก' },
    { id: 'mouse_king',    emoji: '🖱️', name: 'ราชาเมาส์',      desc: 'คลิกโดนเป้า 100 ครั้ง' },
    { id: 'lightning',     emoji: '⚡', name: 'พิมพ์เร็วสายฟ้า', desc: 'พิมพ์เร็วในด่านพิมพ์' },
    { id: 'no_miss',       emoji: '🎯', name: 'ไม่พลาดเลย',     desc: 'ผ่านด่านโดยไม่เสียหัวใจ' },
    { id: 'combo_master',  emoji: '🔥', name: 'Combo Master',   desc: 'ทำคอมโบถึง x10' },
    { id: 'perfect',       emoji: '💯', name: 'Perfect Stage',  desc: 'ได้ 3 ดาวในด่านใด ๆ' },
    { id: 'explorer',      emoji: '🧭', name: 'นักสำรวจ',       desc: 'เจอ Easter Egg' },
    { id: 'all_clear',     emoji: '🏅', name: 'ผ่านทุกด่าน',    desc: 'ผ่านครบ 10 ด่าน' },
    { id: 'star_collector',emoji: '⭐', name: 'สะสมดาวครบ',     desc: 'ได้ดาวครบ 30 ดวง' },
    { id: 'coin_collector',emoji: '🪙', name: 'สะสมเหรียญครบ',  desc: 'สะสมเหรียญ 500' },
  ];

  /* ---------- Achievement (เป้าหมายระยะยาว) ---------- */
  const ACHIEVEMENTS = [
    { id: 'play_7days',  emoji: '📅', name: 'เล่นครบ 7 วัน',    check: (s) => s.stats.daysPlayed.length >= 7 },
    { id: 'all_levels',  emoji: '🗺️', name: 'ผ่านทุกด่าน',     check: (s) => s.stats.levelsCleared >= 10 },
    { id: 'all_stars',   emoji: '🌟', name: 'ได้ดาวครบ 30',    check: (s) => s.stars >= 30 },
    { id: 'rich',        emoji: '💰', name: 'เหรียญครบ 500',   check: (s) => (s.coins >= 500) || ((s.stats.coinsEver || 0) >= 500) },
    { id: 'play_10h',    emoji: '⏰', name: 'เล่นครบ 10 ชม.',  check: (s) => s.stats.totalPlaySeconds >= 36000 },
    { id: 'click_10k',   emoji: '👆', name: 'คลิกครบ 10000',   check: (s) => s.stats.totalClicks >= 10000 },
    { id: 'type_5k',     emoji: '⌨️', name: 'พิมพ์ครบ 5000',   check: (s) => s.stats.totalTyped >= 5000 },
  ];

  /* ---------- นิยามด่าน (10 ด่าน) + ตำแหน่งบนแผนที่ ---------- */
  // pos = เปอร์เซ็นต์ตำแหน่งบนแผนที่ (x,y) เพื่อวาดเส้นทางแบบมาริโอ้
  const LEVELS = [
    { id: 1,  type: 'clickGarden',   name: 'สวนคลิกสนุก',     emoji: '🦋', color: '#5fbf6f', pos: [15, 88] },
    { id: 2,  type: 'bubblePop',     name: 'ป๊อปฟองอากาศ',    emoji: '🫧', color: '#4dabf7', pos: [38, 80] },
    { id: 3,  type: 'dragDrop',      name: 'ลากของเข้าตะกร้า', emoji: '🧺', color: '#ffa94d', pos: [62, 84] },
    { id: 4,  type: 'findLetter',    name: 'ตามหาตัวอักษร',   emoji: '🔍', color: '#7c5cf0', pos: [82, 72] },
    { id: 5,  type: 'keyboardHero',  name: 'ฮีโร่คีย์บอร์ด',   emoji: '⌨️', color: '#ff6fab', pos: [70, 56] },
    { id: 6,  type: 'typeWords',     name: 'พิมพ์คำศัพท์',     emoji: '📝', color: '#20c997', pos: [45, 52] },
    { id: 7,  type: 'typeSentence',  name: 'พิมพ์ประโยค',     emoji: '📖', color: '#f783ac', pos: [22, 44] },
    { id: 8,  type: 'maze',          name: 'ผจญภัยเขาวงกต',   emoji: '🌀', color: '#845ef7', pos: [38, 30] },
    { id: 9,  type: 'treasureRun',   name: 'วิ่งล่าสมบัติ',    emoji: '🏃', color: '#fab005', pos: [62, 26] },
    { id: 10, type: 'boss',          name: 'บอสใหญ่',         emoji: '👹', color: '#e64980', pos: [82, 14] },
  ];

  /* ---------- แบบภารกิจ Daily Challenge (สุ่มจากรายการนี้) ---------- */
  const DAILY_POOL = [
    { id: 'click100',  emoji: '👆', text: 'คลิกให้ได้ 100 ครั้ง',      metric: 'clicks',   goal: 100, reward: { coins: 30, exp: 20 } },
    { id: 'type80',    emoji: '⌨️', text: 'พิมพ์ถูก 80 ตัว',           metric: 'typed',    goal: 80,  reward: { coins: 30, exp: 20 } },
    { id: 'clear2',    emoji: '🏁', text: 'ผ่านด่าน 2 ครั้ง',          metric: 'clears',   goal: 2,   reward: { coins: 40, exp: 25 } },
    { id: 'coins50',   emoji: '🪙', text: 'สะสมเหรียญ 50',             metric: 'coinsRun', goal: 50,  reward: { stars: 1, exp: 20 } },
    { id: 'noHeart',   emoji: '❤️', text: 'ผ่านด่านโดยไม่เสียหัวใจ',   metric: 'perfectRun', goal: 1, reward: { coins: 50, stars: 1 } },
    { id: 'combo5',    emoji: '🔥', text: 'ทำคอมโบถึง x5',            metric: 'combo',    goal: 5,   reward: { coins: 35, exp: 20 } },
  ];

  /* ---------- ตารางเลเวล/EXP ---------- */
  function expForLevel(lvl) { return 100 + (lvl - 1) * 60; }  // EXP ที่ต้องใช้เพื่อขึ้นเลเวลถัดไป

  /* ---------- helper ค้นหา ---------- */
  const byId = (list, id) => list.find((x) => x.id === id);

  return {
    CHARACTERS, THAI_CONSONANTS, WORDS, SENTENCES, SHOP_ITEMS,
    BADGES, ACHIEVEMENTS, LEVELS, DAILY_POOL, expForLevel, byId,
    getChar: (id) => byId(CHARACTERS, id),
    getLevel: (id) => byId(LEVELS, id),
  };
})();
