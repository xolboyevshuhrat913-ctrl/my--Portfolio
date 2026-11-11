# ansible-server-setup

Ansible yordamida serverni sozlash: **common**, **users**, **ufw**, **docker**, **nginx** rollari.
Sinov muhiti: ikkita Vagrant VM (`web1` — 192.168.56.11, `web2` — 192.168.56.12, Ubuntu 22.04).

## Tuzilma

```
ansible-server-setup/
├── Vagrantfile                      # web1, web2; Ansible VM ichiga o'rnatiladi (ansible_local)
├── ansible.cfg
├── requirements.yml
├── Makefile                         # Linux/macOS/WSL uchun qisqa buyruqlar
├── inventories/vagrant/
│   ├── hosts.yml                    # tashqaridan (SSH orqali) ishga tushirish uchun
│   └── group_vars/all.yml           # barcha o'zgaruvchilar shu yerda
├── playbooks/
│   ├── site.yml                     # asosiy playbook
│   └── verify.yml                   # natijani tekshirish
└── roles/
    ├── common/    # paketlar, hostname, timezone, SSH hardening
    ├── users/     # foydalanuvchilar, guruhlar, SSH kalitlar, sudo
    ├── ufw/       # firewall: default deny + ruxsat etilgan portlar
    ├── docker/    # Docker CE (rasmiy repo), Compose plagini, daemon.json
    └── nginx/     # nginx, virtual hostlar, index.html
```

Rollar tartibi muhim: `users` guruhlarni `docker` o'rnatilishidan oldin yaratadi.

## Talablar (Windows, Linux, macOS)

- [VirtualBox](https://www.virtualbox.org/) va [Vagrant](https://developer.hashicorp.com/vagrant/downloads)
- Ansible o'rnatish **shart emas**: u VM ichiga avtomatik o'rnatiladi.

## Ishga tushirish

Buyruqlar **o'z kompyuteringizda** (CMD/PowerShell), loyiha papkasi ichida yoziladi:

```
cd ansible-server-setup
vagrant up
```

Birinchi ishga tushish 10-15 daqiqa oladi (box yuklanadi, Ansible o'rnatiladi, rollar ishlaydi).

Qayta sozlash (idempotent) va tekshirish:

```
vagrant provision
vagrant ssh web1 -c "cd /vagrant && ANSIBLE_CONFIG=/vagrant/ansible.cfg ansible-playbook -i localhost, -c local -e @inventories/vagrant/group_vars/all.yml playbooks/verify.yml"
```

(Linux/macOS/WSL'da shu ikkisi uchun `make provision` va `make verify` bor.)

Faqat bitta rolni ishga tushirish:

```
# PowerShell:  $env:ANSIBLE_ARGS="--tags nginx"; vagrant provision
# CMD:         set ANSIBLE_ARGS=--tags nginx && vagrant provision
# Linux/WSL:   ANSIBLE_ARGS="--tags nginx" vagrant provision
```

## Sozlash

Hammasi `inventories/vagrant/group_vars/all.yml` ichida:

- `users_managed` — foydalanuvchilar. **`ssh_keys` ga o'z ochiq kalitingizni qo'ying**
  (Windows: `type %USERPROFILE%\.ssh\id_ed25519.pub`). SSH hardening parol bilan kirishni o'chiradi
  (`vagrant` foydalanuvchisi o'z kaliti bilan kirishda davom etadi).
- `ufw_rules` — ochiladigan portlar (22, 80, 443).
- `nginx_sites` — saytlar ro'yxati.
- `common_timezone`, `common_packages`.

## Qo'lda tekshirish

```
vagrant ssh web1
sudo ufw status verbose        # Status: active, deny (incoming)
docker --version && docker compose version
systemctl status nginx
curl -I http://localhost       # HTTP/1.1 200 OK
id deploy                      # sudo va docker guruhlari
exit
```

Brauzerda: http://192.168.56.11 va http://192.168.56.12

Idempotentlik: `vagrant provision` ni ikkinchi marta ishga tushiring, oxirida `changed=0` bo'lishi kerak.

## Eslatmalar

- **Docker va UFW**: Docker `-p 8080:80` bilan e'lon qilingan portlarni UFW'ni chetlab o'tib ochadi.
  Cheklash uchun `127.0.0.1:8080:80` ko'rinishida e'lon qiling yoki `DOCKER-USER` zanjiridan foydalaning.
- SSH uchun UFW'da `limit` emas `allow` ishlatilgan: ko'p ulanish rate-limit'ga tushmasligi uchun.
- Tashqaridan (haqiqiy serverga) ishga tushirish: `inventories/vagrant/hosts.yml` ni o'zgartirib,
  Ansible o'rnatilgan mashinadan `ansible-playbook playbooks/site.yml`.

## Tekshiruvlar

```
make check    # ansible-playbook --syntax-check
make lint     # ansible-lint (production profili)
```
## 🚀 Mening Loyihalarim (Portfolio)

- [01. Ansible bilan Server Sozlanishi](Tasks/01-Ansible-Server-Setup/README.md)
- [02. Docker va CI/CD (Flask ilovasi)](Tasks/02-Docker-CICD/README.md)
- [03. Olmaliq EduMap (Interaktiv Xarita va Google Auth)](Tasks/03-Olmaliq-EduMap/README.md)
