# assets/images

เกมนี้ใช้ **emoji + วาดด้วย Canvas/CSS** เป็นกราฟิกหลัก จึงยังไม่มีไฟล์รูปภาพ
และเปิดบน GitHub Pages ได้ทันทีโดยไม่ต้องโหลดรูปจากภายนอก

## วิธีเพิ่มรูปภาพเอง (ถ้าต้องการ)
1. วางไฟล์ `.png` / `.svg` ไว้ในโฟลเดอร์นี้ เช่น `cat.png`
2. อ้างอิงใน CSS: `background-image: url('assets/images/cat.png')`
   หรือใน JS Canvas ด้วย `new Image(); img.src = 'assets/images/cat.png'`
3. ถ้าจะแทนที่ตัวละคร emoji ให้แก้ที่ `js/data.js` (ลิสต์ `CHARACTERS`)
