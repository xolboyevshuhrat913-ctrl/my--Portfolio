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

📌 01-Vazifa: Ansible bilan Server Sozlanishi
Texnologiyalar: Ansible, Vagrant, VirtualBox, Ubuntu, Docker, Nginx, UFW.
Loyiha tavsifi: Vagrant yordamida ikkita virtual server (web1, web2) yaratib, ularni Ansible orqali to'liq avtomatlashtirilgan holda sozlash. 5 ta rol (common, users, ufw, docker, nginx) yaratildi.

🛠 Duch kelgan muammolar va yechimlar:
Windows Firewall va VirtualBox Host-Only tarmoq muammosi: Brauzerda server IP manzillarini (192.168.56.11) ochib bo'lmadi. Tarmoq trafigi to'sib qo'yilgan edi.

Yechim: Windows Firewall'ga 80-portni ochuvchi qoida qo'shdim va muqobil ravishda Port Forwarding (localhost:8081) usulini qo'lladim.

NAT qoidasi to'qnashuvi (Docker/VM): vagrant reload qilganda VirtualBox'da NAT rule already exists xatosi chiqdi.

Yechim: Mavjud VM'larni vagrant destroy -f orqali to'liq tozalab, noldan vagrant up qildim. Bu eski qotib qolgan tarmoq sozlamalarini o'chirdi.

YAML Sintaksis xatosi: SSH kalitni all.yml fayliga qo'shganda fayl formati buzilib, devops foydalanuvchisi yaratilmadi (no such user).

Yechim: YAML'ning bo'sh joylar (indentation) qoidasini tekshirdim va faylni to'g'ri formatda qayta yozdim. verify.yml xatosiz o'tdi (failed=0).


📌 02-Loyiha: Docker va CI/CD Asoslari (Flask ilovasi)
Texnologiyalar: Python (Flask), Docker, GitHub Actions, Pytest.
Loyiha tavsifi: Oddiy Flask ilovasini Docker orqali konteynerlashtirish va GitHub Actions yordamida CI/CD quvurini yaratish. Har safar kod push qilinganda avtomatik testlar ishga tushadi va Docker obrazi yig'iladi.

🛠 Duch kelgan muammolar va yechimlar:
Docker Daemon xatosi: Terminalda failed to connect to the docker API... check if the daemon is running xatosi chiqdi.

Yechim: Kompyuterda Docker Desktop dasturi ishga tushirilmagan ekan. Uni fonda ishga tushirib, muammoni hal qildim.

Konteyner port to'qnashuvi: docker run qilganda port allaqachon bandligi haqida xato chiqdi.

Yechim: Mavjud konteynerni docker ps orqali topib, docker stop va docker rm qilib tozaladim, keyin qayta ishga tushirdim.

CI/CD test xatosi: GitHub Actions'da curl orqali test qilishda 404 xatosi chiqdi.

Yechim: ci-cd.yml faylida ilova ishga tushishi uchun kutish vaqtini (sleep 5) qo'shdim va to'g'ri portga (5000) so'rov yuborishni sozladim.

📌 03-Loyiha: Olmaliq EduMap (Interaktiv xarita va Google Auth)
Texnologiyalar: Node.js, Express, SQLite/PostgreSQL, Docker, Nginx, Let's Encrypt (Certbot), GitHub Actions.
Loyiha tavsifi: Olmaliq shahridagi ta'lim muassasalarini interaktiv xaritada ko'rsatuvchi, Google akkaunt orqali tizimga kirish va ma'lumotlar bazasi bilan ishlaydigan to'liq stack veb-ilova. Serverga deploy qilingan va HTTPS bilan ta'minlangan.

🛠 Duch kelgan muammolar va yechimlar:
Google Auth va YAML formati: db.js faylida jadvallarni yaratishda sintaksis buzilib, users jadvali noto'g'ri ishladi.

Yechim: Baza sxemasini to'liq qayta ko'rib chiqdim va CREATE TABLE qismlarini alohida, toza bloklarga ajratdim.

Serverda Port va Reverse Proxy muammosi: Ilova Docker'da ishlayotgan bo'lsa-da, tashqaridan IP orqali ochib bo'lmadi (404 xatosi). Sababi, Docker konteyneri 3000-portda, tashqi Nginx esa 80-portda ishlayotgan edi.

Yechim: Nginx'ga reverse_proxy (Caddy) va keyinchalik Nginx proxy_pass sozlamalarini kiritib, tashqi so'rovlarni ichki Docker portiga yo'naltirdim. Shuningdek, eski va ziddiyatli Nginx fayllarini o'chirib, toza konfiguratsiya yozdim.

HTTPS (SSL) olishdagi qiyinchilik: IP-manzilga Let's Encrypt orqali sertifikat olishda Certbot xato berdi (IP address is not allowed).

Yechim: Bepul sslip.io domen xizmatidan foydalandim (masalan: 95-216-163-105.sslip.io). Bu orqali haqiqiy domen kabi SSL sertifikatini muvaffaqiyatli oldim va saytni HTTPS'ga o'tkazdim.

Yuklama testi (Load Testing) va Scaling: Sayt soniyasiga nechta so'rov ko'tarishini tekshirdim (ab buyrug'i orqali) va backend'ni 3 ta nusxada (replica) ishga tushirib, Nginx orqali yuklamani taqsimlashni (Load Balancing) sozladim.

📌 04-Vazifa: PostgreSQL Zaxira Nusxasi va Tiklash
Texnologiyalar: PostgreSQL, Bash/CLI.
Loyiha tavsifi: PostgreSQL ma'lumotlar bazasini pg_dump yordamida zaxiralash va pg_restore orqali boshqa alohida bazaga to'liq tiklash amaliyoti.

🛠 Duch kelgan muammolar va yechimlar:
Foydalanuvchi huquqlari (Permission denied): Zaxira faylini yaratishda yoki tiklashda foydalanuvchining ruxsati yetmadi.

Yechim: PostgreSQL'ning postgres superuser foydalanuvchisiga o'tib (sudo -u postgres psql), barcha amallarni to'g'ri huquqlar bilan bajardim.

Jadval va qatorlar sonini solishtirish: Tiklangandan so'ng ma'lumotlar to'g'ri ko'chganiga ishonch hosil qilish kerak edi.

Yechim: Ikkala bazada ham SELECT table_name, count(*) kabi SQL so'rovlarini ishlatib, barcha jadvallar va qatorlar soni bir xil ekanligini isbotladim.

🏆 Xulosa
Ushbu loyihalar davomida men Linux tizimi, tarmoq (Networking), Docker konteynerlashtirish, CI/CD quvurlari (GitHub Actions), Reverse Proxy (Nginx), SSL/HTTPS sozlash va ma'lumotlar bazasi bilan ishlash ko'nikmalarini amalda qo'lladim. Har bir xatolik men uchun yangi saboq bo'ldi va ularni bartaraf etish orqali tizimlarni barqaror ishlashini ta'minladim.
So'ngra brauzeringizda oching:
👉 **`http://localhost:3000`**

### 2. VS Code Live Server bilan ishga tushirish:
Agar `Live Server` (Port 5500) orqali ochsangiz ham, xarita va barcha ma'lumotlar avtomatik tarzda to'liq ishlaydi.
