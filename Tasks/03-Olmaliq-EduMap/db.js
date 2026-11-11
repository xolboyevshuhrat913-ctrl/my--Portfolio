/**
 * Olmaliq EduMap — SQLite Ma'lumotlar Bazasi Moduli
 * Node.js ning o'rnatilgan 'node:sqlite' drayveri orqali ishlaydi (qo'shimcha C++ drayverlarsiz)
 */

const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DB_PATH = path.join(__dirname, 'edumap.db');
const db = new DatabaseSync(DB_PATH);

// 1. Jadval sxemalarini yaratish
function initDatabase() {
  // Foydalanuvchilar jadvali (Google orqali ro'yxatdan o'tganlar)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      picture TEXT,
      provider TEXT DEFAULT 'google',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Muassasalar jadvali
  db.exec(`
    CREATE TABLE IF NOT EXISTS institutions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      categoryName TEXT,
      badge TEXT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      address TEXT NOT NULL,
      landmark TEXT,
      phone TEXT,
      workHours TEXT,
      rating REAL DEFAULT 4.5,
      reviewsCount INTEGER DEFAULT 0,
      type TEXT,
      priceRange TEXT,
      directions TEXT, -- JSON array
      description TEXT,
      telegram TEXT,
      instagram TEXT,
      features TEXT, -- JSON array
      image TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Sevimlilar jadvali (Foydalanuvchi saqlagan markazlar)
  db.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      institution_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, institution_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(institution_id) REFERENCES institutions(id) ON DELETE CASCADE
    );
  `);

  // Sharhlar va baholar jadvali
  db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      institution_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_picture TEXT,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Ma'lumotlarni dastlabki to'ldirish (Agar bo'sh bo'lsa)
  seedInstitutions();
}

// 2. data.js dan ma'lumotlarni bazaga ko'chirish (Seeding)
function seedInstitutions() {
  const itRow = db.prepare('SELECT COUNT(*) as cnt FROM institutions WHERE category = ?').get('it');
  if (itRow && itRow.cnt > 0) {
    return; // Allaqachon to'ldirilgan va yangilangan
  }

  console.log("Ma'lumotlar bazasi yangilanmoqda (IT va Sport toifalari ajratilmoqda)...");
  db.exec('DELETE FROM institutions');

  // data.js faylini o'qish
  const dataPath = path.join(__dirname, 'data.js');
  if (!fs.existsSync(dataPath)) return;

  const dataContent = fs.readFileSync(dataPath, 'utf-8');
  // data.js global o'zgaruvchi e'lon qilgani sababli eval/Function orqali olish
  const match = dataContent.match(/const OLMALIQ_EDUCATIONAL_DATA\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) return;

  let initialData = [];
  try {
    initialData = eval(match[1]);
  } catch (err) {
    console.error("data.js ni tahlil qilishda xatolik:", err);
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO institutions (
      id, name, category, categoryName, badge, lat, lng, address, landmark,
      phone, workHours, rating, reviewsCount, type, priceRange, directions,
      description, telegram, instagram, features, image
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  for (const item of initialData) {
    insertStmt.run(
      item.id,
      item.name,
      item.category,
      item.categoryName,
      item.badge || '',
      item.lat,
      item.lng,
      item.address,
      item.landmark || '',
      item.phone || '',
      item.workHours || '',
      item.rating || 4.5,
      item.reviewsCount || 0,
      item.type || '',
      item.priceRange || '',
      JSON.stringify(item.directions || []),
      item.description || '',
      item.telegram || '',
      item.instagram || '',
      JSON.stringify(item.features || []),
      item.image || ''
    );
  }

  console.log(`✅ ${initialData.length} ta muassasa bazaga muvaffaqiyatli saqlandi!`);
}

// 3. Foydalanuvchi bilan ishlash (Google Auth)
function findOrCreateGoogleUser({ id, email, name, picture, provider = 'google' }) {
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (existing) {
    db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP, name = ?, picture = ? WHERE id = ?')
      .run(name, picture, existing.id);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id);
  }

  const userId = id || `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  db.prepare(`
    INSERT INTO users (id, email, name, picture, provider)
    VALUES (?, ?, ?, ?, ?)
  `).run(userId, email, name, picture, provider);

  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

// 4. Muassasalar bilan ishlash
function getAllInstitutions() {
  const rows = db.prepare('SELECT * FROM institutions ORDER BY rating DESC').all();
  return rows.map(r => ({
    ...r,
    directions: JSON.parse(r.directions || '[]'),
    features: JSON.parse(r.features || '[]')
  }));
}

function getInstitutionById(id) {
  const row = db.prepare('SELECT * FROM institutions WHERE id = ?').get(id);
  if (!row) return null;
  return {
    ...row,
    directions: JSON.parse(row.directions || '[]'),
    features: JSON.parse(row.features || '[]')
  };
}

// 5. Sevimlilar bilan ishlash
function getUserFavorites(userId) {
  const rows = db.prepare(`
    SELECT i.* FROM institutions i
    JOIN favorites f ON i.id = f.institution_id
    WHERE f.user_id = ?
    ORDER BY f.created_at DESC
  `).all(userId);

  return rows.map(r => ({
    ...r,
    directions: JSON.parse(r.directions || '[]'),
    features: JSON.parse(r.features || '[]')
  }));
}

function toggleFavorite(userId, institutionId) {
  const existing = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND institution_id = ?').get(userId, institutionId);
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
    return { isFavorite: false };
  } else {
    db.prepare('INSERT INTO favorites (user_id, institution_id) VALUES (?, ?)').run(userId, institutionId);
    return { isFavorite: true };
  }
}

function isInstitutionFavorite(userId, institutionId) {
  if (!userId) return false;
  const row = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND institution_id = ?').get(userId, institutionId);
  return Boolean(row);
}

// 6. Sharhlar va baholar
function addReview(institutionId, userId, userName, userPicture, rating, comment) {
  db.prepare(`
    INSERT INTO reviews (institution_id, user_id, user_name, user_picture, rating, comment)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(institutionId, userId, userName, userPicture, rating, comment);

  // Muassasa umumiy reytingini qayta hisoblash
  const stats = db.prepare(`
    SELECT AVG(rating) as avg_rating, COUNT(*) as cnt
    FROM reviews
    WHERE institution_id = ?
  `).get(institutionId);

  if (stats && stats.cnt > 0) {
    db.prepare('UPDATE institutions SET rating = ?, reviewsCount = reviewsCount + 1 WHERE id = ?')
      .run(Number(stats.avg_rating.toFixed(1)), institutionId);
  }

  return getReviewsByInstitution(institutionId);
}

function getReviewsByInstitution(institutionId) {
  return db.prepare(`
    SELECT * FROM reviews WHERE institution_id = ? ORDER BY created_at DESC
  `).all(institutionId);
}

module.exports = {
  initDatabase,
  findOrCreateGoogleUser,
  getUserById,
  getAllInstitutions,
  getInstitutionById,
  getUserFavorites,
  toggleFavorite,
  isInstitutionFavorite,
  addReview,
  getReviewsByInstitution
};