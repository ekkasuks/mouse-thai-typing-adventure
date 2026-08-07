# assets/fonts

เกมใช้ **ฟอนต์ระบบ** (system-ui / Sarabun / Prompt ที่มีในเครื่อง) เพื่อให้เปิดได้ทันที
ไม่ต้องต่อเน็ตโหลดฟอนต์

## วิธีฝังฟอนต์เอง (ถ้าต้องการหน้าตาเหมือนกันทุกเครื่อง)
1. วางไฟล์ฟอนต์ เช่น `Sarabun.woff2` ในโฟลเดอร์นี้
2. เพิ่มบนสุดของ `style.css`:
   ```css
   @font-face {
     font-family: 'Sarabun';
     src: url('assets/fonts/Sarabun.woff2') format('woff2');
     font-display: swap;
   }
   ```
3. ตัวแปร `--font` ใน `:root` เรียกใช้ฟอนต์นี้อยู่แล้ว
