# 🎓 Olmaliq EduMap — Full-Stack Interaktiv Ta'lim Xaritasi

**Olmaliq EduMap** — Olmaliq shahridagi barcha oliy ta'lim muassasalari (OTM), IT akademiyalar, xorijiy til markazlari, maktablar va kasb-hunar texnikumlarining interaktiv xaritasi va ma'lumotlar bazasi.

Loyihada **Frontend** (HTML5, CSS3, JavaScript, Leaflet.js) va **Backend** (Node.js, Express, SQLite, Google Auth) to'liq integratsiya qilingan.

---

## ✨ Imkoniyatlar va Yangiliklar

1. **🗺️ Interaktiv Xarita (Leaflet.js & OpenStreetMap):**
   - 20+ ta Olmaliqdagi ta'lim maskanlarining aniq koordinatalari.
   - Har bir toifaning maxsus rangli SVG markeri (OTM, IT, Xorijiy tillar, Maktab, Texnikum).
   - Xaritani surganda (`drag`) yangi hududdagi muassasalar avtomatik yuklanadi (Dynamic Viewport Auto-load).

2. **🎯 Eng Yaqin 3 Ta O'quv Markazini Ko'rsatish:**
   - **GPS geolokatsiya** ("Mening joylashuvim") yoki **Xaritadan tanlash** orqali o'z nuqtangizni belgilash.
   - **Haversine formulasi** bo'yicha masofa (m / km) va piyoda/mashinada borish vaqti avtomatik hisoblanadi.
   - Xaritada 3 ta eng yaqin markazgacha punktir marshrut chiziqlari tortiladi (#1, #2, #3).

3. **🔑 Google Akkaunt Bilan Kirish (Google Authentication):**
   - Rasmiy **Google Identity Services (GIS)** tugmasi integratsiya qilingan.
   - Localhost yoki sinov uchun **1-bosishda Google Demo hisobi bilan kirish** imkoniyati mavjud.
   - Kirilgach, foydalanuvchi avatari, ismi, emaili ko'rinadi.

4. **💾 SQLite Ma'lumotlar Bazasi (`edumap.db`):**
   - `users`: Google orqali kirgan foydalanuvchilar ma'lumotlari.
   - `institutions`: Barcha ta'lim muassasalarining to'liq ma'lumotlari.
   - `favorites`: Foydalanuvchilar saqlagan sevimli markazlar (❤️).
   - `reviews`: Foydalanuvchilar qoldirgan yulduzli baholar va fikr-mulohazalar.

---

## 📁 Fayllar Strukturasi

```text
css/
│
├── server.js          # Node.js & Express backend server (Port 3000)
├── db.js              # SQLite ma'lumotlar bazasi drayveri va jadvallar
├── edumap.db          # Haqiqiy SQLite ma'lumotlar bazasi fayli
├── package.json       # Loyiha qaramliklari (express, cors, cookie-parser)
│
├── index.html         # Asosiy veb-sahifa va boshqaruv paneli
├── style.css          # Zamonaviy UI, Google tugmasi, Glassmorphism stillari
├── app.js             # Xarita logikasi, Google Auth, API ulanish
├── data.js            # Ma'lumotlar bazasi va zaxira ma'lumotlar
└── README.md          # Loyiha qo'llanmasi
```

---

## 🚀 Loyihani Ishga Tushirish

### 1. Backend Server bilan ishga tushirish (Tavsiya etiladi - Barcha funksiyalar to'liq ishlaydi):

Terminalda (PowerShell yoki CMD) loyiha papkasida quyidagilarni bajaring:

```powershell
node server.js
```

So'ngra brauzeringizda oching:
👉 **`http://localhost:3000`**

### 2. VS Code Live Server bilan ishga tushirish:
Agar `Live Server` (Port 5500) orqali ochsangiz ham, xarita va barcha ma'lumotlar avtomatik tarzda to'liq ishlaydi.
