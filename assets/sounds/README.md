# assets/sounds

เสียงประกอบทั้งหมด **สังเคราะห์สด ๆ ด้วย Web Audio API** (`js/audio.js`)
จึงยังไม่มีไฟล์เสียง และไม่ต้องดาวน์โหลดอะไรเพิ่ม

## วิธีใช้ไฟล์เสียงจริงแทน (ถ้าต้องการ)
1. วางไฟล์ `.mp3` / `.ogg` ไว้ในโฟลเดอร์นี้ เช่น `coin.mp3`
2. ใน`js/audio.js` เพิ่มการโหลดไฟล์แล้วแทนที่ฟังก์ชัน `play(name)`:
   ```js
   const files = { coin: new Audio('assets/sounds/coin.mp3') };
   function play(name){ if(!settings().sound) return; const a = files[name]; if(a){ a.currentTime = 0; a.play(); } }
   ```
