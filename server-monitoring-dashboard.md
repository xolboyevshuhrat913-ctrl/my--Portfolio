# Server Monitoring Dashboard

**Muallif:** Shuhrat Xolboyev  
**Yo'nalish:** DevOps, monitoring, Linux administratsiya

## 1. Loyiha maqsadi

O'quv markazining umumiy serveri (`rabola-devops-server`) ko'p foydalanuvchi va ko'plab Docker konteynerlar bilan band ishlaydi. Server holatini (CPU, RAM, disk, load, tarmoq), sudo va SSH kirishlari hamda Docker loglarini bir joyda ko'rish uchun alohida monitoring serverda dashboard qurildi.

Asosiy g'oya: kuzatuvchi tizim kuzatiladigan serverdan ajratilgan bo'lishi kerak. Asosiy server buzilsa ham, metrikalar va loglar saqlanib qoladi.

## 2. Arxitektura

| Server | Roli |
|---|---|
| `rabola-devops-server` | Kuzatiladigan server. Unda faqat bitta yengil agent (Grafana Alloy, Docker konteynerida) ishlaydi |
| AWS EC2 (Ubuntu) | Dashboard serveri: Grafana, Prometheus, Loki |

Agent ma'lumotni dashboard serveriga o'zi yuboradi (push modeli): metrikalar Prometheus ga (9090), loglar Loki ga (3100). Shuning uchun kuzatiladigan serverda kiruvchi port ochish shart bo'lmadi.

## 3. Ishlatilgan texnologiyalar

- **Ansible** – dashboard serverini avtomatik sozlash (bazaviy paketlar, SSH xavfsizligi, fail2ban, chrony, monitoring roli)
- **Docker va Docker Compose** – Grafana, Prometheus, Loki va agentni ishga tushirish
- **Grafana** – vizualizatsiya, ikkita dashboard: "Server va Docker" hamda "Audit: sudo, SSH va Docker loglari"
- **Prometheus** – metrikalar ombori
- **Loki** – loglar ombori
- **Grafana Alloy** – agent (node metrikalari, cAdvisor, jurnal va Docker loglari)
- **AWS EC2 va Security Groups** – server va tarmoq cheklovlari
- **SSH, SSH tunnel, scp** – xavfsiz kirish va fayl ko'chirish
- **WSL (Ubuntu) va Windows** – ishlab chiqish muhiti

## 4. Uchragan muammolar va yechimlar

### 4.1. WSL va PowerShell buyruqlarini adashtirish

**Muammo:** `wsl -u root passwd ...` buyrug'i WSL ichida yozilib, ishlamadi.  
**Yechim:** Buyruq qaysi terminalga tegishli ekanini prompt orqali ajratishni o'rgandim: `PS C:\Users\...>` – PowerShell, `user@LAPTOP...:~$` – WSL.

### 4.2. SSH: `Permission denied (publickey)`

**Muammo:** Ansible serverga kira olmadi.  
**Sabab:** Noto'g'ri `.pem` kalit yoki foydalanuvchi nomi.  
**Yechim:** Barcha kalit va foydalanuvchi kombinatsiyalarini sinaydigan bitta sikl (`for k in ...; for u in ...`) yozib, ishlaydigan juftlikni topdim (`key.pem` + `ubuntu`). `/mnt/c` dagi kalitlarga `chmod 600` ruxsati to'g'rilandi.

### 4.3. Ansible: eski callback plagini xatosi

**Muammo:** Playbook boshida `community.general.yaml callback plugin has been removed` xatosi bilan to'xtadi.  
**Yechim:** `ansible.cfg` da `stdout_callback = default` va `callback_result_format = yaml` qilindi.

### 4.4. Ishlayotgan serverga xavf tug'dirmaslik

**Muammo:** To'liq playbook Docker, UFW va tizim yangilanishlarini o'zgartiradi. Dashboard serverida esa boshqa ilova (edumap) ishlab turgan edi.  
**Yechim:** Avval serverni faqat o'qish rejimida tekshirdim (`docker ps`, `ufw status`, `ls /home`). Keyin playbookni qisqartirdim (docker va firewall rollari olib tashlandi), `--check --diff` bilan sinab, so'ng ishga tushirdim. Tarmoq cheklovlari UFW o'rniga AWS Security Group orqali qilindi.

### 4.5. Port to'qnashuvi (3000)

**Muammo:** Edumap 3000-portni band qilgan, Grafana ham odatda shu portni ishlatadi.  
**Yechim:** Grafana 3001-portga ko'chirildi va tashqariga ochilmadi. Unga faqat SSH tunnel orqali kiriladi.

### 4.6. Security Group qoidalari ishlamadi (connection timed out)

**Muammo:** Agent dashboard serveriga ulana olmadi, hatto 3000-port ham o'tmadi.  
**Sabab:** Qoidalar `server` guruhiga qo'shilgan edi, instansga esa `launch-wizard-2` guruhi ulangan ekan.  
**Yechim:** Instansning Security tabidan haqiqiy guruhni topib, 3100 va 9090 portlarini faqat `95.216.163.105/32` manbasi uchun o'sha guruhga qo'shdim. Shundan keyin Prometheus `Ready`, Loki `ready` javob berdi.  
**Saboq:** Mavjud qoidani tahrirlab yubormaslik kerak. Yangi qoida uchun **Add rule** ishlatiladi. Muammoni tarmoq, port tinglash (`ss -tln`) va AWS tomonidan bosqichma-bosqich ajratib topdim.

### 4.7. Loki `Ingester not ready`

**Muammo:** Loki birinchi ishga tushganda tayyor emas deb javob berdi.  
**Yechim:** Bu normal holat ekanini bildim. 15-20 soniya kutgach `ready` bo'ldi.

### 4.8. Fayl ko'chirish va noto'g'ri papkada buyruq

**Muammo:** WSL dan `scp` o'tmadi (kalit ro'yxatdan o'tmagan), natijada `docker compose up -d` yaratilmagan papka o'rniga boshqa papkada ishladi.  
**Yechim:** Papkani Windows orqali ko'chirdim va `docker compose` dan oldin doim `pwd` bilan joyni tekshirishni odat qildim. Umumiy serverda hech narsa o'chirilmadi.

### 4.9. Dashboardda ma'lumot ko'rinmasligi

**Muammo:** Grafiklar bo'sh ko'rindi.  
**Sabab:** Vaqt oralig'i "Last 6 hours" edi, agent esa endigina ishga tushgan edi.  
**Yechim:** Vaqt oralig'ini qisqartirish kerakligini bildim.

## 5. Natija va topilmalar

- Dashboard ishlayapti: Uptime, CPU, RAM, disk, load va grafiklar real vaqtda ko'rinadi.
- Monitoring orqali serverda diqqatga sazovor holatlar aniqlandi: CPU 100% ga yaqin, load average ~34, disk ~89% to'lgan.
- Umumiy serverda hech narsa o'chirilmadi va boshqa foydalanuvchilarning loyihalariga tegilmadi.

## 6. Hali hal qilinmagan masalalar

- "Konteynerlar" paneli ma'lumot ko'rsatmayapti: cAdvisor alohida konteynerlarni ko'rmayapti (Prometheus da `container_last_seen` uchun faqat 1 ta qator).
- Alloy agenti ~25-32% CPU ishlatmoqda. `docker-compose.yml` da CPU limit qo'yish va jurnal yig'ishni yengillashtirish rejalashtirilgan.
- Agent va dashboard o'rtasida ma'lumot hozircha shifrlanmagan HTTP orqali ketadi. Keyingi qadam: WireGuard yoki TLS.

## 7. Nimani o'rgandim

- Ansible bilan serverni avtomatlashtirish va xavfsiz tekshirish (`--check`, `--diff`)
- Prometheus, Loki, Grafana va Alloy orqali monitoring arxitekturasi
- AWS Security Group, SSH kalitlar va SSH tunnel
- Muammoni bosqichma-bosqich ajratib topish: tarmoq, port, guruh, qoida
- Umumiy serverda ehtiyotkorlik bilan ishlash

## 8. Dashboard havolasi

Grafana tashqariga ochilmagan, faqat SSH tunnel orqali ochiladi:

```bash
ssh -i ~/keys/key.pem -L 3001:127.0.0.1:3001 ubuntu@16.176.169.89
```

Tunnel ochiq bo'lganda dashboard: **http://localhost:3001**

Bu havola faqat tunnel ochgan kompyuterda ishlaydi. Portfolioga ko'rib chiqish uchun skrinshotlar qo'shish tavsiya etiladi.
