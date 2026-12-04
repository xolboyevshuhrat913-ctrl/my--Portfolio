/**
 * Olmaliq EduMap — Backend Server (Node.js & Express)
 * Ma'lumotlar bazasi (SQLite) va Google Auth tizimi bilan integratsiya qilingan
 * 
 * XAVFSIZLIK YANGILANISHI: Cookie maxfiy kaliti .env fayliga o'tkazildi.
 */

require('dotenv').config(); // .env faylini o'qish uchun

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('node:path');
const db = require('./db.js');

const app = express();
const PORT = process.env.PORT || 3000;

// Maxfiy kalitni .env dan olish (Agar .env bo'lmasa, xatolik bermasligi uchun zaxira kalit)
const SESSION_SECRET = process.env.COOKIE_SECRET || 'fallback_secret_key_change_me_in_production';

// Ma'lumotlar bazasini ishga tushirish
db.initDatabase();

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(SESSION_SECRET)); // Endi kalit .env dan olinadi

// Oddiy sessiya aniqlash yordamchisi (Cookie or Authorization header)
function getCurrentUser(req) {
  const userId = req.cookies.edumap_session || req.headers['x-user-id'];
  if (!userId) return null;
  return db.getUserById(userId);
}

// JWT payload decode (Google GIS tokeni uchun)
function parseJwtPayload(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = Buffer.from(base64, 'base64').toString('utf-8');
    return JSON.parse(jsonPayload);
  } catch (err) {
    return null;
  }
}

// ==========================================================================
// API ENDPOINTLARI
// ==========================================================================

// 1. Barcha ta'lim muassasalarini olish (Filter va Viewport bilan)
app.get('/api/institutions', (req, res) => {
  try {
    let list = db.getAllInstitutions();
    const { category, search, minLat, maxLat, minLng, maxLng } = req.query;

    // Kategoriya filtri
    if (category && category !== 'all') {
      list = list.filter(item => item.category === category);
    }

    // Matnli qidiruv
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(item => {
        return (
          item.name.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q) ||
          (item.landmark || '').toLowerCase().includes(q) ||
          item.directions.some(d => d.toLowerCase().includes(q))
        );
      });
    }

    // Xarita maydoni (Viewport bounds) bo'yicha filtrlash
    if (minLat && maxLat && minLng && maxLng) {
      const bMinLat = parseFloat(minLat);
      const bMaxLat = parseFloat(maxLat);
      const bMinLng = parseFloat(minLng);
      const bMaxLng = parseFloat(maxLng);
      list = list.filter(item =>
        item.lat >= bMinLat && item.lat <= bMaxLat &&
        item.lng >= bMinLng && item.lng <= bMaxLng
      );
    }

    // Foydalanuvchi tizimga kirgan bo'lsa, sevimlilarini belgilash
    const user = getCurrentUser(req);
    const userFavs = user ? db.getUserFavorites(user.id).map(f => f.id) : [];

    const enriched = list.map(item => ({
      ...item,
      isFavorite: userFavs.includes(item.id)
    }));

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (err) {
    console.error("GET /api/institutions xatosi:", err);
    res.status(500).json({ success: false, message: "Serverda xatolik yuz berdi" });
  }
});

// 2. Yagona muassasani batafsil olish (Sharhlari bilan)
app.get('/api/institutions/:id', (req, res) => {
  try {
    const item = db.getInstitutionById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: "Muassasa topilmadi" });
    }

    const reviews = db.getReviewsByInstitution(req.params.id);
    const user = getCurrentUser(req);
    const isFavorite = user ? db.isInstitutionFavorite(user.id, item.id) : false;

    res.json({
      success: true,
      data: {
        ...item,
        isFavorite,
        reviews
      }
    });
  } catch (err) {
    console.error("GET /api/institutions/:id xatosi:", err);
    res.status(500).json({ success: false, message: "Server xatosi" });
  }
});

// 3. Haversine bo'yicha eng yaqin 3 ta markazni olish
app.get('/api/institutions/nearest/top3', (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ success: false, message: "lat va lng parametrlari kerak" });
    }

    const all = db.getAllInstitutions();

    // Haversine formulasi
    function getDistanceKm(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = (lat2 - lat1) * (Math.PI / 180);
      const dLon = (lon2 - lon1) * (Math.PI / 180);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * (Math.PI / 180)) *
          Math.cos(lat2 * (Math.PI / 180)) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    }

    const sorted = all.map(item => {
      const dist = getDistanceKm(lat, lng, item.lat, item.lng);
      return {
        ...item,
        distanceKm: dist,
        distanceFormatted: dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`,
        walkMins: Math.max(1, Math.round((dist / 5) * 60)),
        carMins: Math.max(1, Math.round((dist / 30) * 60))
      };
    }).sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({
      success: true,
      top3: sorted.slice(0, 3)
    });
  } catch (err) {
    console.error("GET /api/institutions/nearest/top3 xatosi:", err);
    res.status(500).json({ success: false, message: "Hisoblashda xatolik" });
  }
});

// ==========================================================================
// GOOGLE AUTHENTICATION & FOYDALANUVCHILAR
// ==========================================================================

// 4. Foydalanuvchi o'zining shaxsiy Google hisobi bilan kirishi / ro'yxatdan o'tishi
app.post('/api/auth/custom-google', (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, message: "Iltimos, to'g'ri Google emailingizni kiriting" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name && name.trim()) ? name.trim() : cleanEmail.split('@')[0];

    // Google stilidagi chiroyli profil avatari
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=0D8ABC&color=fff&size=128&bold=true`;

    const user = db.findOrCreateGoogleUser({
      id: `google_${Buffer.from(cleanEmail).toString('hex').substring(0, 16)}`,
      email: cleanEmail,
      name: cleanName,
      picture: avatarUrl,
      provider: 'google'
    });

    res.cookie('edumap_session', user.id, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.json({
      success: true,
      message: `Xush kelibsiz, ${user.name}! Google hisobingiz saqlandi.`,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture,
        favoritesCount: db.getUserFavorites(user.id).length,
        favoriteIds: db.getUserFavorites(user.id).map(f => f.id)
      }
    });
  } catch (err) {
    console.error("POST /api/auth/custom-google xatosi:", err);
    res.status(500).json({ success: false, message: "Google orqali ro'yxatdan o'tishda xatolik" });
  }
});

// 5. Rasmiy Google Identity Services (GIS) orqali kirish
app.post('/api/auth/google', (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ success: false, message: "Google credential token topilmadi" });
    }

    const payload = parseJwtPayload(credential);
    if (!payload || !payload.email) {
      return res.status(400).json({ success: false, message: "Google tokeni yaroqsiz" });
    }

    // Foydalanuvchini SQLite bazasiga saqlash yoki yangilash
    const user = db.findOrCreateGoogleUser({
      id: `google_${payload.sub}`,
      email: payload.email,
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(payload.name || 'User')}&background=0D8ABC&color=fff`,
      provider: 'google'
    });

    // Sessiya cookisini o'rnatish
    res.cookie('edumap_session', user.id, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 kun
      sameSite: 'lax'
    });

    res.json({
      success: true,
      message: "Google orqali muvaffaqiyatli tizimga kirildi",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture
      }
    });
  } catch (err) {
    console.error("POST /api/auth/google xatosi:", err);
    res.status(500).json({ success: false, message: "Google avtorizatsiyasida xatolik" });
  }
});

// 6. Tezkor Sinov Uchun Google Demo Login (Localhostda Google Client ID bo'lmaganda ham 1-bosishda kirish)
app.post('/api/auth/demo-login', (req, res) => {
  try {
    const demoAccounts = [
      {
        id: 'google_demo_101',
        email: 'abdurashid.karimov@gmail.com',
        name: 'Abdurashid Karimov',
        picture: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        provider: 'google'
      },
      {
        id: 'google_demo_102',
        email: 'malika.usmonova@gmail.com',
        name: 'Malika Usmonova',
        picture: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        provider: 'google'
      }
    ];

    const selected = req.body.accountIndex === 1 ? demoAccounts[1] : demoAccounts[0];
    const user = db.findOrCreateGoogleUser(selected);

    res.cookie('edumap_session', user.id, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    });

    res.json({
      success: true,
      message: "Google akkaunt orqali muvaffaqiyatli kirildi!",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture
      }
    });
  } catch (err) {
    console.error("POST /api/auth/demo-login xatosi:", err);
    res.status(500).json({ success: false, message: "Kirishda xatolik yuz berdi" });
  }
});

// 7. Joriy sessiyadagi foydalanuvchini olish
app.get('/api/auth/me', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) {
    return res.json({ success: false, user: null });
  }

  const favorites = db.getUserFavorites(user.id);

  res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      picture: user.picture,
      provider: user.provider,
      created_at: user.created_at,
      favoritesCount: favorites.length,
      favoriteIds: favorites.map(f => f.id)
    }
  });
});

// 8. Tizimdan chiqish (Logout)
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('edumap_session');
  res.json({ success: true, message: "Tizimdan muvaffaqiyatli chiqildi" });
});

// ==========================================================================
// SEVIMLILAR VA SHARHLAR (DATABASE CRUD)
// ==========================================================================

// 9. Foydalanuvchining saqlangan sevimli muassasalarini olish
app.get('/api/favorites', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: "Avval tizimga kiring" });
  }

  const favorites = db.getUserFavorites(user.id);
  res.json({ success: true, count: favorites.length, data: favorites });
});

// 10. Sevimlilarga qo'shish / o'chirish (Toggle)
app.post('/api/favorites/toggle', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: "Sevimlilarga qo'shish uchun Google orqali kiring" });
  }

  const { institutionId } = req.body;
  if (!institutionId) {
    return res.status(400).json({ success: false, message: "institutionId ko'rsatilmadi" });
  }

  const result = db.toggleFavorite(user.id, institutionId);
  res.json({
    success: true,
    isFavorite: result.isFavorite,
    message: result.isFavorite ? "Sevimlilarga qo'shildi ❤️" : "Sevimlilardan olib tashlandi"
  });
});

// 11. Muassasaga sharh va baho qoldirish
app.post('/api/reviews', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: "Fikr bildirish uchun Google orqali kiring" });
  }

  const { institutionId, rating, comment } = req.body;
  if (!institutionId || !rating || !comment) {
    return res.status(400).json({ success: false, message: "Barcha maydonlarni to'ldiring" });
  }

  const parsedRating = parseInt(rating, 10);
  if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return res.status(400).json({ success: false, message: "Baho 1 dan 5 gacha bo'lishi kerak" });
  }

  const updatedReviews = db.addReview(
    institutionId,
    user.id,
    user.name,
    user.picture,
    parsedRating,
    comment.trim()
  );

  res.json({
    success: true,
    message: "Fikringiz muvaffaqiyatli saqlandi!",
    reviews: updatedReviews
  });
});

// 12. Tizim statistikasi
app.get('/api/stats', (req, res) => {
  try {
    const institutions = db.getAllInstitutions();
    res.json({
      success: true,
      stats: {
        totalInstitutions: institutions.length,
        categories: {
          universities: institutions.filter(i => i.category === 'university').length,
          courses: institutions.filter(i => i.category === 'course').length,
          languages: institutions.filter(i => i.category === 'language').length,
          schools: institutions.filter(i => i.category === 'school').length,
          colleges: institutions.filter(i => i.category === 'college').length
        }
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Statistika xatosi" });
  }
});

// Statik frontend fayllarni tarqatish (HTML, CSS, JS)
app.use(express.static(path.join(__dirname)));


app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Serverni ishga tushirish
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🎓 Olmaliq EduMap serveri muvaffaqiyatli ishga tushdi!`);
  console.log(`🌐 Manzil: http://localhost:${PORT}`);
  console.log(`💾 SQLite bazasi: edumap.db faol`);
  console.log(`🔑 Google Auth & API tayyor`);
  console.log(`====================================================`);
});
