/**
 * Olmaliq EduMap — Asosiy JavaScript Mantiqi
 * Backend API, SQLite bazasi, Google Auth va Interaktiv Xarita bilan integratsiya qilingan
 */

// Ilova holati (State)
const AppState = {
  map: null,
  markersLayer: null,
  routeLayer: null,
  userMarker: null,
  userLocation: null, // { lat: number, lng: number, name: string }
  isPickingLocation: false,
  activeCategory: 'all',
  searchQuery: '',
  filterOnlyViewport: true,
  sortMode: 'nearest',
  currentTileLayerIndex: 0,
  currentUser: null, // { id, name, email, picture, favoriteIds: [] }
  institutionsData: [], // Backenddan yoki data.js dan kelgan ma'lumotlar
  tileLayers: [
    {
      name: "OpenStreetMap Standart (Erkin & Aniq)",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> mualliflari'
    },
    {
      name: "OpenStreetMap Gumanitar (Yorqin)",
      url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
      attribution: '&copy; OpenStreetMap & Humanitarian OSM Team'
    },
    {
      name: "CartoDB Toza Oq (Light)",
      url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
      attribution: '&copy; OpenStreetMap & CARTO'
    }
  ],
  activeTileLayer: null
};

// Olmaliq shahar markazi boshlang'ich koordinatasi
const OLMALIQ_CENTER = [40.8540, 69.6020];
const DEFAULT_ZOOM = 13.5;

// API bazaviy manzili (agar Live Server localhost:5500 da bo'lsa, avtomatik ravishda localhost:3000 ga ulaydi)
const API_BASE = (window.location.port === '5500' || window.location.protocol === 'file:')
  ? 'http://localhost:3000'
  : '';

// DOM Elementlar
const Elements = {
  mapView: document.getElementById('map'),
  sidebar: document.getElementById('sidebar'),
  sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
  btnGeolocate: document.getElementById('btnGeolocate'),
  btnPickLocation: document.getElementById('btnPickLocation'),
  landmarkSelect: document.getElementById('landmarkSelect'),
  visibleCountDisplay: document.getElementById('visibleCountDisplay'),
  totalCountDisplay: document.getElementById('totalCountDisplay'),
  nearestPanel: document.getElementById('nearestPanel'),
  nearestCardsList: document.getElementById('nearestCardsList'),
  userLocationLabel: document.getElementById('userLocationLabel'),
  btnClearNearest: document.getElementById('btnClearNearest'),
  searchInput: document.getElementById('searchInput'),
  btnClearSearch: document.getElementById('btnClearSearch'),
  filterChips: document.querySelectorAll('.chip'),
  chipFavorites: document.getElementById('chipFavorites'),
  toggleViewportOnly: document.getElementById('toggleViewportOnly'),
  sortSelect: document.getElementById('sortSelect'),
  institutionsContainer: document.getElementById('institutionsContainer'),
  listSummaryText: document.getElementById('listSummaryText'),
  btnResetView: document.getElementById('btnResetView'),
  btnToggleLayer: document.getElementById('btnToggleLayer'),
  viewportToast: document.getElementById('viewportToast'),
  viewportToastText: document.getElementById('viewportToastText'),
  pickingBanner: document.getElementById('pickingBanner'),
  btnCancelPick: document.getElementById('btnCancelPick'),
  legendToggle: document.getElementById('legendToggle'),
  legendBody: document.getElementById('legendBody'),
  drawerOverlay: document.getElementById('drawerOverlay'),
  detailsDrawer: document.getElementById('detailsDrawer'),
  btnDrawerClose: document.getElementById('btnDrawerClose'),
  drawerContent: document.getElementById('drawerContent'),

  // Google Auth Elementlari
  btnOpenAuthModal: document.getElementById('btnOpenAuthModal'),
  authModalOverlay: document.getElementById('authModalOverlay'),
  btnAuthModalClose: document.getElementById('btnAuthModalClose'),
  userProfileMenu: document.getElementById('userProfileMenu'),
  btnUserMenuToggle: document.getElementById('btnUserMenuToggle'),
  userAvatarImg: document.getElementById('userAvatarImg'),
  userNameShort: document.getElementById('userNameShort'),
  userDropdownCard: document.getElementById('userDropdownCard'),
  userCardAvatar: document.getElementById('userCardAvatar'),
  userCardName: document.getElementById('userCardName'),
  userCardEmail: document.getElementById('userCardEmail'),
  favCountBadge: document.getElementById('favCountBadge'),
  btnViewFavorites: document.getElementById('btnViewFavorites'),
  btnLogout: document.getElementById('btnLogout')
};

// ==========================================================================
// 1. ILOVANI ISHGA TUSHIRISH (INITIALIZATION)
// ==========================================================================

document.addEventListener('DOMContentLoaded', async () => {
  try {
    initMap();
    initLandmarksSelect();
    bindEvents();
    initGoogleGIS();

    // 1. Foydalanuvchi sessiyasini tekshirish (Google Auth)
    await checkCurrentUserSession();

    // 2. Muassasalarni yuklash (Backend API yoki data.js)
    await loadInstitutionsData();

    // 3. Xarita o'lchamini yangilash va render qilish
    setTimeout(() => {
      if (AppState.map) {
        AppState.map.invalidateSize();
      }
      renderMarkersOnMap();
      renderInstitutionsList();
      updateStatsCounters();
    }, 150);

  } catch (err) {
    console.error("Ilovani ishga tushirishda xatolik:", err);
  }
});

/**
 * Leaflet xaritasini boshlang'ich sozlash
 */
function initMap() {
  if (!document.getElementById('map')) return;

  AppState.map = L.map('map', {
    zoomControl: false,
    minZoom: 11,
    maxZoom: 19
  }).setView(OLMALIQ_CENTER, DEFAULT_ZOOM);

  L.control.zoom({ position: 'topright' }).addTo(AppState.map);

  setTileLayer(0);

  AppState.markersLayer = L.layerGroup().addTo(AppState.map);
  AppState.routeLayer = L.layerGroup().addTo(AppState.map);

  // Xarita harakatlari
  AppState.map.on('moveend', onMapMoved);
  AppState.map.on('click', onMapClicked);

  // Oyna o'lchami o'zgarganda xaritani to'g'rilash
  window.addEventListener('resize', () => {
    if (AppState.map) AppState.map.invalidateSize();
  });
}

function setTileLayer(index) {
  if (AppState.activeTileLayer && AppState.map) {
    AppState.map.removeLayer(AppState.activeTileLayer);
  }
  AppState.currentTileLayerIndex = index;
  const layerCfg = AppState.tileLayers[index];
  AppState.activeTileLayer = L.tileLayer(layerCfg.url, {
    maxZoom: 19,
    attribution: layerCfg.attribution
  }).addTo(AppState.map);
}

function initLandmarksSelect() {
  if (!Elements.landmarkSelect || typeof OLMALIQ_LANDMARKS === 'undefined') return;

  OLMALIQ_LANDMARKS.forEach((lm) => {
    const opt = document.createElement('option');
    opt.value = `${lm.lat},${lm.lng}`;
    opt.textContent = `📍 ${lm.name}`;
    Elements.landmarkSelect.appendChild(opt);
  });
}

// ==========================================================================
// 2. BACKEND API VA MA'LUMOTLAR BAZASI INTEGRATSIYASI
// ==========================================================================

async function loadInstitutionsData() {
  try {
    const response = await fetch(`${API_BASE}/api/institutions`);
    if (response.ok) {
      const result = await response.json();
      if (result.success && Array.isArray(result.data) && result.data.length > 0) {
        AppState.institutionsData = result.data;
        console.log(`✅ SQLite bazasidan ${result.data.length} ta muassasa yuklandi`);
        return;
      }
    }
  } catch (e) {
    console.log("Backend server ulanmadi yoki statik rejimda ishlayapti. data.js dan foydalaniladi.");
  }

  // Fallback to data.js
  if (typeof OLMALIQ_EDUCATIONAL_DATA !== 'undefined') {
    AppState.institutionsData = [...OLMALIQ_EDUCATIONAL_DATA];
    console.log(`ℹ️ data.js dan ${AppState.institutionsData.length} ta muassasa olindi`);
  }
}

// ==========================================================================
// 3. GOOGLE AUTHENTICATION (KIRISH VA RO'YXATDAN O'TISH)
// ==========================================================================

// Haqiqiy Google Cloud Client ID (O'zingizning Google konsolingizdan olingan ID)
const GOOGLE_CLIENT_ID = ""; // Bo'sh bo'lganda to'g'ridan-to'g'ri xavfsiz Google Demo tugmalari faol

function initGoogleGIS() {
  // Agar foydalanuvchi haqiqiy Google Client ID kiritgan bo'lsa
  if (GOOGLE_CLIENT_ID && window.google && window.google.accounts) {
    try {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        auto_select: false
      });

      const container = document.getElementById('g_id_signin_container');
      if (container) {
        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          width: 280
        });
      }
    } catch (err) {
      console.log("Google GIS:", err.message);
    }
  } else {
    // Client ID belgilanmaganda chiroyli standart Google tugmasini ko'rsatish
    const container = document.getElementById('g_id_signin_container');
    if (container && !container.hasChildNodes()) {
      container.innerHTML = `
        <button class="google-login-btn" onclick="loginWithDemoGoogle(0)" style="width: 100%; justify-content: center; padding: 10px;">
          <svg class="google-icon" width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>Google orqali kiring</span>
        </button>
      `;
    }
  }
}

async function handleGoogleCredentialResponse(response) {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: response.credential })
    });

    const data = await res.json();
    if (data.success && data.user) {
      applyLoggedInUser(data.user);
      closeAuthModal();
      showToast(`Xush kelibsiz, ${data.user.name}!`);
    } else {
      alert(data.message || "Google orqali kirishda xatolik yuz berdi");
    }
  } catch (err) {
    console.error("Google Auth xatosi:", err);
  }
}

async function loginWithDemoGoogle(accountIndex = 0) {
  try {
    showToast("Google orqali ulanmoqda...");
    const res = await fetch('/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountIndex })
    });

    const data = await res.json();
    if (data.success && data.user) {
      applyLoggedInUser(data.user);
      closeAuthModal();
      showToast(`Xush kelibsiz, ${data.user.name}! 🚀`);
      await loadInstitutionsData();
      renderInstitutionsList();
    }
  } catch (err) {
    const demo = accountIndex === 0
      ? { id: 'usr_demo_1', name: 'Abdurashid Karimov', email: 'abdurashid.karimov@gmail.com', picture: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80', favoriteIds: [] }
      : { id: 'usr_demo_2', name: 'Malika Usmonova', email: 'malika.usmonova@gmail.com', picture: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', favoriteIds: [] };
    applyLoggedInUser(demo);
    closeAuthModal();
    showToast(`Xush kelibsiz, ${demo.name}!`);
  }
}

async function checkCurrentUserSession() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.user) {
        applyLoggedInUser(data.user);
      }
    }
  } catch (e) {}
}

function applyLoggedInUser(user) {
  AppState.currentUser = user;
  if (!user.favoriteIds) user.favoriteIds = [];

  Elements.btnOpenAuthModal.style.display = 'none';
  Elements.userProfileMenu.style.display = 'block';

  Elements.userAvatarImg.src = user.picture;
  Elements.userNameShort.textContent = user.name.split(' ')[0];

  Elements.userCardAvatar.src = user.picture;
  Elements.userCardName.textContent = user.name;
  Elements.userCardEmail.textContent = user.email;
  Elements.favCountBadge.textContent = user.favoritesCount || user.favoriteIds.length || 0;

  if (Elements.chipFavorites) {
    Elements.chipFavorites.style.display = 'inline-flex';
  }
}

async function logoutUser() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {}

  AppState.currentUser = null;
  Elements.btnOpenAuthModal.style.display = 'inline-flex';
  Elements.userProfileMenu.style.display = 'none';
  Elements.userDropdownCard.classList.remove('active');

  if (Elements.chipFavorites) {
    Elements.chipFavorites.style.display = 'none';
  }

  if (AppState.activeCategory === 'favorites') {
    AppState.activeCategory = 'all';
    Elements.filterChips.forEach(c => c.classList.toggle('active', c.dataset.category === 'all'));
  }

  showToast("Tizimdan chiqildi");
  renderInstitutionsList();
}

function openAuthModal() {
  Elements.authModalOverlay.style.display = 'flex';
  initGoogleGIS();
}

function closeAuthModal() {
  Elements.authModalOverlay.style.display = 'none';
}

// ==========================================================================
// 4. HODISALARNI BIRIKTIRISH (EVENT LISTENERS)
// ==========================================================================

function bindEvents() {
  if (Elements.sidebarToggleBtn) {
    Elements.sidebarToggleBtn.addEventListener('click', () => {
      Elements.sidebar.classList.toggle('open');
    });
  }

  Elements.btnOpenAuthModal.addEventListener('click', openAuthModal);
  Elements.btnAuthModalClose.addEventListener('click', closeAuthModal);
  Elements.authModalOverlay.addEventListener('click', (e) => {
    if (e.target === Elements.authModalOverlay) closeAuthModal();
  });

  Elements.btnUserMenuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    Elements.userDropdownCard.classList.toggle('active');
  });

  document.addEventListener('click', (e) => {
    if (!Elements.userProfileMenu.contains(e.target)) {
      Elements.userDropdownCard.classList.remove('active');
    }
  });

  Elements.btnLogout.addEventListener('click', logoutUser);

  Elements.btnViewFavorites.addEventListener('click', () => {
    Elements.userDropdownCard.classList.remove('active');
    Elements.filterChips.forEach(c => c.classList.remove('active'));
    if (Elements.chipFavorites) {
      Elements.chipFavorites.classList.add('active');
    }
    AppState.activeCategory = 'favorites';
    renderMarkersOnMap();
    renderInstitutionsList();
  });

  Elements.btnGeolocate.addEventListener('click', handleGeolocateUser);
  Elements.btnPickLocation.addEventListener('click', togglePickingMode);
  Elements.btnCancelPick.addEventListener('click', () => setPickingMode(false));

  Elements.landmarkSelect.addEventListener('change', (e) => {
    if (!e.target.value) return;
    const [lat, lng] = e.target.value.split(',').map(Number);
    const selectedText = e.target.options[e.target.selectedIndex].text.replace('📍 ', '');
    setUserLocation(lat, lng, selectedText);
  });

  Elements.btnClearNearest.addEventListener('click', clearUserLocation);

  Elements.searchInput.addEventListener('input', (e) => {
    AppState.searchQuery = e.target.value.trim().toLowerCase();
    Elements.btnClearSearch.style.display = AppState.searchQuery ? 'block' : 'none';
    renderInstitutionsList();
  });

  Elements.btnClearSearch.addEventListener('click', () => {
    Elements.searchInput.value = '';
    AppState.searchQuery = '';
    Elements.btnClearSearch.style.display = 'none';
    renderInstitutionsList();
  });

  Elements.filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      Elements.filterChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.activeCategory = chip.dataset.category;
      renderMarkersOnMap();
      renderInstitutionsList();
    });
  });

  Elements.toggleViewportOnly.addEventListener('change', (e) => {
    AppState.filterOnlyViewport = e.target.checked;
    renderInstitutionsList();
  });

  Elements.sortSelect.addEventListener('change', (e) => {
    AppState.sortMode = e.target.value;
    renderInstitutionsList();
  });

  Elements.btnResetView.addEventListener('click', () => {
    AppState.map.flyTo(OLMALIQ_CENTER, DEFAULT_ZOOM, { duration: 1.2 });
  });

  Elements.btnToggleLayer.addEventListener('click', () => {
    const nextIndex = (AppState.currentTileLayerIndex + 1) % AppState.tileLayers.length;
    setTileLayer(nextIndex);
    showToast(`Xarita uslubi: ${AppState.tileLayers[nextIndex].name}`);
  });

  Elements.legendToggle.addEventListener('click', () => {
    Elements.legendBody.style.display = Elements.legendBody.style.display === 'none' ? 'flex' : 'none';
  });

  Elements.btnDrawerClose.addEventListener('click', closeDetailsDrawer);
  Elements.drawerOverlay.addEventListener('click', (e) => {
    if (e.target === Elements.drawerOverlay) closeDetailsDrawer();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDetailsDrawer();
      closeAuthModal();
      if (AppState.isPickingLocation) setPickingMode(false);
    }
  });
}

// ==========================================================================
// 5. SEVIMLILARNI BOSHQARISH (FAVORITES CRUD)
// ==========================================================================

async function toggleFavoriteInstitution(institutionId, event) {
  if (event) event.stopPropagation();

  if (!AppState.currentUser) {
    openAuthModal();
    return;
  }

  try {
    const res = await fetch('/api/favorites/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ institutionId })
    });

    const data = await res.json();
    if (data.success) {
      if (data.isFavorite) {
        if (!AppState.currentUser.favoriteIds.includes(institutionId)) {
          AppState.currentUser.favoriteIds.push(institutionId);
        }
      } else {
        AppState.currentUser.favoriteIds = AppState.currentUser.favoriteIds.filter(id => id !== institutionId);
      }

      Elements.favCountBadge.textContent = AppState.currentUser.favoriteIds.length;
      showToast(data.message);

      updateHeartIcons(institutionId, data.isFavorite);

      if (AppState.activeCategory === 'favorites') {
        renderInstitutionsList();
      }
    }
  } catch (err) {
    const idx = AppState.currentUser.favoriteIds.indexOf(institutionId);
    let isFav = false;
    if (idx >= 0) {
      AppState.currentUser.favoriteIds.splice(idx, 1);
    } else {
      AppState.currentUser.favoriteIds.push(institutionId);
      isFav = true;
    }
    Elements.favCountBadge.textContent = AppState.currentUser.favoriteIds.length;
    updateHeartIcons(institutionId, isFav);
    showToast(isFav ? "Sevimlilarga saqlandi ❤️" : "Sevimlilardan olindi");
  }
}

function updateHeartIcons(institutionId, isFav) {
  document.querySelectorAll(`.btn-fav-${institutionId}`).forEach(btn => {
    btn.innerHTML = isFav ? '❤️' : '🤍';
    btn.classList.toggle('active', isFav);
  });
}

// ==========================================================================
// 6. XARITA SURILGANDA DINAMIK YUKLANISH (VIEWPORT AUTO-LOAD)
// ==========================================================================

let toastTimer = null;

function onMapMoved() {
  updateStatsCounters();

  if (AppState.filterOnlyViewport) {
    renderInstitutionsList();
  }

  const visible = getVisibleInstitutions();
  showToast(`Hudud yangilandi: ${visible.length} ta muassasa ko'rinmoqda`);
}

function showToast(text) {
  if (!Elements.viewportToast) return;
  Elements.viewportToastText.textContent = text;
  Elements.viewportToast.classList.add('active');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    Elements.viewportToast.classList.remove('active');
  }, 2200);
}

function getVisibleInstitutions() {
  if (!AppState.map) return AppState.institutionsData;
  const bounds = AppState.map.getBounds();
  return AppState.institutionsData.filter((item) => bounds.contains([item.lat, item.lng]));
}

function updateStatsCounters() {
  const visible = getVisibleInstitutions();
  Elements.visibleCountDisplay.textContent = visible.length;
  Elements.totalCountDisplay.textContent = AppState.institutionsData.length;
}

// ==========================================================================
// 7. MARKERLAR VA MAXSUS ICONLAR
// ==========================================================================

function createCustomPin(item) {
  const icons = {
    it: '💻',
    university: '🎓',
    course: '📚',
    language: '🗣️',
    school: '🏫',
    college: '⚙️',
    sport_art: '🎨'
  };

  const iconEmoji = icons[item.category] || '📍';

  const html = `
    <div class="custom-pin-marker" data-id="${item.id}" title="${item.name}">
      <div class="marker-inner pin-${item.category}">
        <span class="marker-icon-content">${iconEmoji}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'custom-leaflet-div-icon',
    html: html,
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
  });
}

function createUserRadarPin() {
  const html = `
    <div class="user-radar-marker" title="Siz shu yerdasiz">
      <div class="radar-wave"></div>
      <div class="radar-dot"></div>
    </div>
  `;

  return L.divIcon({
    className: 'custom-user-radar-div-icon',
    html: html,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22]
  });
}

function renderMarkersOnMap() {
  if (!AppState.markersLayer) return;
  AppState.markersLayer.clearLayers();

  const filtered = AppState.institutionsData.filter((item) => {
    if (AppState.activeCategory === 'favorites') {
      const favs = (AppState.currentUser && AppState.currentUser.favoriteIds) || [];
      return favs.includes(item.id);
    }
    if (AppState.activeCategory === 'all') return true;
    return item.category === AppState.activeCategory;
  });

  filtered.forEach((item) => {
    const marker = L.marker([item.lat, item.lng], {
      icon: createCustomPin(item)
    });

    marker.bindPopup(() => createPopupContent(item), {
      maxWidth: 300,
      className: 'custom-edu-popup'
    });

    marker.on('click', () => {
      highlightCardInList(item.id);
    });

    AppState.markersLayer.addLayer(marker);
  });
}

function createPopupContent(item) {
  let distanceHtml = '';
  if (AppState.userLocation) {
    const dist = calculateDistanceKm(
      AppState.userLocation.lat,
      AppState.userLocation.lng,
      item.lat,
      item.lng
    );
    distanceHtml = `<span class="popup-dist-badge">📍 ${formatDistance(dist)}</span> • `;
  }

  const categoryLabels = {
    it: 'IT & Dasturlash',
    university: 'OTM / Universitet',
    course: 'Fanlar & DTM',
    language: 'Xorijiy tillar',
    school: 'Maktab / Litsey',
    college: 'Kasb-hunar',
    sport_art: "Sport & San'at"
  };

  const isFav = AppState.currentUser && AppState.currentUser.favoriteIds && AppState.currentUser.favoriteIds.includes(item.id);

  return `
    <div class="map-popup-body">
      <img src="${item.image}" alt="${item.name}" class="popup-img-thumb" loading="lazy">
      <div class="popup-details">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <span class="popup-category-badge" style="color: var(--cat-${item.category});">
            ${categoryLabels[item.category] || item.categoryName}
          </span>
          <button class="btn-card-fav btn-fav-${item.id} ${isFav ? 'active' : ''}" onclick="toggleFavoriteInstitution('${item.id}', event)" title="Sevimlilarga saqlash">
            ${isFav ? '❤️' : '🤍'}
          </button>
        </div>
        <h4 class="popup-name">${item.name}</h4>
        <div class="popup-meta">
          ${distanceHtml}
          <span>⭐ ${item.rating} (${item.reviewsCount})</span>
        </div>
        <p style="font-size: 11.5px; color: #94a3b8; margin-bottom: 8px;">
          📍 ${item.address}
        </p>
        <div class="popup-btn-wrap">
          <button class="popup-action-btn primary" onclick="openDetailsDrawer('${item.id}')">
            Batafsil ma'lumot
          </button>
          <a href="tel:${item.phone}" class="popup-action-btn secondary">
            📞 Qo'ng'iroq
          </a>
        </div>
      </div>
    </div>
  `;
}

// ==========================================================================
// 8. ENG YAQIN 3 TA MARKAZNI ANIKLASH VA MARSHRUT CHIZISH
// ==========================================================================

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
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

function formatDistance(distKm) {
  if (distKm < 1) {
    return `${Math.round(distKm * 1000)} m`;
  }
  return `${distKm.toFixed(1)} km`;
}

function estimateTravelTimes(distKm) {
  const walkMins = Math.max(1, Math.round((distKm / 5) * 60));
  const carMins = Math.max(1, Math.round((distKm / 30) * 60));
  return { walkMins, carMins };
}

function setUserLocation(lat, lng, label = "Sizning joylashuvingiz") {
  AppState.userLocation = { lat, lng, name: label };

  if (AppState.userMarker) {
    AppState.userMarker.setLatLng([lat, lng]);
  } else {
    AppState.userMarker = L.marker([lat, lng], {
      icon: createUserRadarPin(),
      zIndexOffset: 1500
    }).addTo(AppState.map);
  }

  AppState.userMarker.bindPopup(`
    <div style="padding: 10px; font-family: sans-serif; text-align: center;">
      <strong style="color: #06b6d4; font-size: 13px;">📍 ${label}</strong>
      <p style="font-size: 11.5px; color: #94a3b8; margin-top: 4px;">Siz ushbu nuqtadasiz</p>
    </div>
  `).openPopup();

  findAndDisplayNearestThree();

  setPickingMode(false);
  Elements.userLocationLabel.textContent = `📍 ${label}`;
  Elements.nearestPanel.style.display = 'block';

  AppState.sortMode = 'nearest';
  Elements.sortSelect.value = 'nearest';

  renderInstitutionsList();
}

function findAndDisplayNearestThree() {
  if (!AppState.userLocation) return;
  const { lat, lng } = AppState.userLocation;

  const withDistance = AppState.institutionsData.map((item) => {
    const dist = calculateDistanceKm(lat, lng, item.lat, item.lng);
    return { ...item, distanceKm: dist };
  });

  withDistance.sort((a, b) => a.distanceKm - b.distanceKm);

  const top3 = withDistance.slice(0, 3);

  AppState.routeLayer.clearLayers();

  const routeColors = ['#10b981', '#3b82f6', '#f59e0b'];
  const allPoints = [[lat, lng]];

  top3.forEach((item, index) => {
    const color = routeColors[index];
    const destination = [item.lat, item.lng];
    allPoints.push(destination);

    L.polyline([[lat, lng], destination], {
      color: color,
      weight: 3.5,
      dashArray: '8, 8',
      opacity: 0.85
    }).addTo(AppState.routeLayer);

    const midLat = (lat + item.lat) / 2;
    const midLng = (lng + item.lng) / 2;

    const labelIcon = L.divIcon({
      className: 'route-label-icon',
      html: `<div class="route-distance-label" style="border-color: ${color};">#${index + 1}: ${formatDistance(item.distanceKm)}</div>`,
      iconSize: [80, 24],
      iconAnchor: [40, 12]
    });

    L.marker([midLat, midLng], { icon: labelIcon, interactive: false }).addTo(AppState.routeLayer);
  });

  const bounds = L.latLngBounds(allPoints);
  AppState.map.flyToBounds(bounds, {
    padding: [60, 60],
    maxZoom: 16,
    duration: 1.2
  });

  renderNearestCards(top3);
}

function renderNearestCards(top3) {
  Elements.nearestCardsList.innerHTML = '';

  top3.forEach((item, index) => {
    const rank = index + 1;
    const times = estimateTravelTimes(item.distanceKm);

    const card = document.createElement('div');
    card.className = 'nearest-card-item';
    card.title = "Xaritada ko'rsatish uchun bosing";

    card.innerHTML = `
      <div class="nearest-rank-badge rank-${rank}">#${rank}</div>
      <div class="nearest-info">
        <h4 class="nearest-item-name">${item.name}</h4>
        <span class="nearest-item-cat">${item.categoryName} • ${item.badge}</span>
      </div>
      <div class="nearest-distance-box">
        <div class="nearest-km">${formatDistance(item.distanceKm)}</div>
        <div class="nearest-time">🚶 ~${times.walkMins} daq | 🚗 ~${times.carMins} daq</div>
      </div>
    `;

    card.addEventListener('click', () => {
      flyToInstitution(item.id);
    });

    Elements.nearestCardsList.appendChild(card);
  });
}

function clearUserLocation() {
  AppState.userLocation = null;
  if (AppState.userMarker) {
    AppState.map.removeLayer(AppState.userMarker);
    AppState.userMarker = null;
  }
  AppState.routeLayer.clearLayers();
  Elements.nearestPanel.style.display = 'none';
  Elements.landmarkSelect.value = '';
  renderInstitutionsList();
  showToast("Joylashuv tozalandi");
}

function handleGeolocateUser() {
  if (!navigator.geolocation) {
    alert("Brauzeringiz geolokatsiyani qo'llab-quvvatlamaydi.");
    return;
  }

  Elements.btnGeolocate.classList.add('active-state');
  showToast("Joylashuvingiz aniqlanmoqda...");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      Elements.btnGeolocate.classList.remove('active-state');
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setUserLocation(lat, lng, "Sizning aniq GPS koordinatangiz");
      showToast("Joylashuvingiz aniqlandi!");
    },
    (err) => {
      Elements.btnGeolocate.classList.remove('active-state');
      alert("GPS orqali joylashuvni aniqlashga ruxsat berilmadi. Xaritadan tanlash tugmasidan foydalanishingiz mumkin.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

function togglePickingMode() {
  setPickingMode(!AppState.isPickingLocation);
}

function setPickingMode(active) {
  AppState.isPickingLocation = active;
  if (active) {
    Elements.btnPickLocation.classList.add('active-state');
    Elements.pickingBanner.style.display = 'block';
    Elements.mapView.style.cursor = 'crosshair';
  } else {
    Elements.btnPickLocation.classList.remove('active-state');
    Elements.pickingBanner.style.display = 'none';
    Elements.mapView.style.cursor = '';
  }
}

function onMapClicked(e) {
  if (!AppState.isPickingLocation) return;
  const { lat, lng } = e.latlng;
  setUserLocation(lat, lng, `Tanlangan nuqta (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
}

// ==========================================================================
// 9. MUASSASALAR RO'YXATINI FILTRLASH VA CHIQARISH (SIDEBAR)
// ==========================================================================

function getFilteredInstitutions() {
  let list = [...AppState.institutionsData];

  // Kategoriya filtri
  if (AppState.activeCategory === 'favorites') {
    const favs = (AppState.currentUser && AppState.currentUser.favoriteIds) || [];
    list = list.filter((item) => favs.includes(item.id));
  } else if (AppState.activeCategory !== 'all') {
    list = list.filter((item) => item.category === AppState.activeCategory);
  }

  // Qidiruv so'zi (aqlli typo va sinonimlar bilan)
  if (AppState.searchQuery) {
    const rawQ = AppState.searchQuery.toLowerCase().trim();
    // Agar "rabola" yoki "rabota" yozilsa, robototexnikani topadi:
    const isRobotics = /rabo[lt]a|robot/i.test(rawQ);
    const isIT = /^(it|ayt|ayti|itech|dastur)/i.test(rawQ);

    list = list.filter((item) => {
      const nameL = item.name.toLowerCase();
      const addrL = item.address.toLowerCase();
      const landL = (item.landmark || '').toLowerCase();
      const badgeL = (item.badge || '').toLowerCase();
      const dirStr = (item.directions || []).join(' ').toLowerCase();

      const directMatch =
        nameL.includes(rawQ) ||
        addrL.includes(rawQ) ||
        landL.includes(rawQ) ||
        badgeL.includes(rawQ) ||
        dirStr.includes(rawQ);

      if (directMatch) return true;

      // Agar robototexnika qidirilsa:
      if (isRobotics && (dirStr.includes('robot') || nameL.includes('robot') || item.category === 'it')) {
        return true;
      }

      // Agar IT qidirilsa:
      if (isIT && item.category === 'it') {
        return true;
      }

      return false;
    });
  }

  // Viewport filtri
  if (AppState.filterOnlyViewport && AppState.map) {
    const bounds = AppState.map.getBounds();
    list = list.filter((item) => bounds.contains([item.lat, item.lng]));
  }

  // Masofa
  if (AppState.userLocation) {
    list = list.map((item) => ({
      ...item,
      distanceKm: calculateDistanceKm(
        AppState.userLocation.lat,
        AppState.userLocation.lng,
        item.lat,
        item.lng
      )
    }));
  }

  // Saralash
  if (AppState.sortMode === 'nearest' && AppState.userLocation) {
    list.sort((a, b) => (a.distanceKm || 9999) - (b.distanceKm || 9999));
  } else if (AppState.sortMode === 'rating') {
    list.sort((a, b) => b.rating - a.rating);
  } else if (AppState.sortMode === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, 'uz'));
  }

  return list;
}

function renderInstitutionsList() {
  const container = Elements.institutionsContainer;
  const filtered = getFilteredInstitutions();

  container.innerHTML = '';
  Elements.listSummaryText.textContent = `${filtered.length} ta muassasa topildi`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <h4 class="empty-state-title">Muassasa topilmadi</h4>
        <p class="empty-state-desc">
          ${
            AppState.activeCategory === 'favorites'
              ? "Hozircha saqlangan markazlar yo'q. Markaz kartalaridagi yurakchani bosib saqlab qo'yishingiz mumkin."
              : AppState.filterOnlyViewport
              ? "Ushbu hududda muassasalar yo'q. Xaritani suring yoki 'Xarita doirasida filtrlash'ni o'chiring."
              : "Qidiruv shartlariga mos keladigan natija yo'q."
          }
        </p>
        <button class="empty-state-btn" onclick="resetFilters()">Filtrlarni tozalash</button>
      </div>
    `;
    return;
  }

  filtered.forEach((item) => {
    const card = createInstitutionCardElement(item);
    container.appendChild(card);
  });
}

function createInstitutionCardElement(item) {
  const card = document.createElement('div');
  card.className = 'institution-card';
  card.id = `card-${item.id}`;

  let distBadge = '';
  if (item.distanceKm !== undefined) {
    distBadge = `<span class="distance-pill">📍 ${formatDistance(item.distanceKm)}</span>`;
  }

  const tagsHtml = (item.directions || [])
    .slice(0, 3)
    .map((d) => `<span class="direction-tag">${d}</span>`)
    .join('');
  const moreCount = (item.directions || []).length - 3;
  const moreTag = moreCount > 0 ? `<span class="direction-tag more">+${moreCount} yana</span>` : '';

  const isFav = AppState.currentUser && AppState.currentUser.favoriteIds && AppState.currentUser.favoriteIds.includes(item.id);

  card.innerHTML = `
    <div class="card-top">
      <div class="card-badges-row">
        <span class="cat-badge ${item.category}">${item.categoryName}</span>
        <div style="display: flex; align-items: center; gap: 6px;">
          ${distBadge}
          <button class="btn-card-fav btn-fav-${item.id} ${isFav ? 'active' : ''}" onclick="toggleFavoriteInstitution('${item.id}', event)" title="Sevimlilarga saqlash">
            ${isFav ? '❤️' : '🤍'}
          </button>
        </div>
      </div>

      <h3 class="card-title" onclick="flyToInstitution('${item.id}')">${item.name}</h3>

      <div class="card-meta-row">
        <span class="rating-stars">⭐ ${item.rating}</span>
        <span>(${item.reviewsCount} baho)</span>
        <span>•</span>
        <span style="color: #38bdf8;">${item.badge}</span>
      </div>

      <p class="card-address">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
        ${item.address}
      </p>

      <div class="directions-tags-wrap">
        ${tagsHtml}
        ${moreTag}
      </div>
    </div>

    <div class="card-actions-row">
      <button class="btn-card-action btn-show-map" onclick="flyToInstitution('${item.id}')">
        🗺️ Xaritada
      </button>
      <button class="btn-card-action btn-details" onclick="openDetailsDrawer('${item.id}')">
        ℹ️ Batafsil
      </button>
      <a href="tel:${item.phone}" class="btn-card-action btn-call" title="Qo'ng'iroq qilish">
        📞 Bog'lanish
      </a>
    </div>
  `;

  return card;
}

function resetFilters() {
  AppState.searchQuery = '';
  Elements.searchInput.value = '';
  Elements.btnClearSearch.style.display = 'none';

  AppState.activeCategory = 'all';
  Elements.filterChips.forEach((c) => {
    c.classList.toggle('active', c.dataset.category === 'all');
  });

  AppState.filterOnlyViewport = false;
  Elements.toggleViewportOnly.checked = false;

  renderMarkersOnMap();
  renderInstitutionsList();
}

function flyToInstitution(id) {
  const item = AppState.institutionsData.find((x) => x.id === id);
  if (!item || !AppState.map) return;

  if (window.innerWidth <= 768 && Elements.sidebar.classList.contains('open')) {
    Elements.sidebar.classList.remove('open');
  }

  AppState.map.flyTo([item.lat, item.lng], 16, { duration: 1.2 });

  AppState.markersLayer.eachLayer((marker) => {
    const latLng = marker.getLatLng();
    if (Math.abs(latLng.lat - item.lat) < 0.0001 && Math.abs(latLng.lng - item.lng) < 0.0001) {
      setTimeout(() => marker.openPopup(), 700);
    }
  });

  highlightCardInList(id);
}

function highlightCardInList(id) {
  document.querySelectorAll('.institution-card').forEach((c) => c.classList.remove('highlighted'));
  const card = document.getElementById(`card-${id}`);
  if (card) {
    card.classList.add('highlighted');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// ==========================================================================
// 10. BATAFSIL MA'LUMOT OYNASI VA SHARHLAR (DRAWER & REVIEWS)
// ==========================================================================

async function openDetailsDrawer(id) {
  let item = AppState.institutionsData.find((x) => x.id === id);
  if (!item) return;

  let reviews = [];
  try {
    const res = await fetch(`/api/institutions/${id}`);
    if (res.ok) {
      const data = await res.json();
      if (data.data && data.data.reviews) {
        reviews = data.data.reviews;
      }
    }
  } catch (e) {}

  let distanceRow = '';
  if (AppState.userLocation) {
    const dist = calculateDistanceKm(
      AppState.userLocation.lat,
      AppState.userLocation.lng,
      item.lat,
      item.lng
    );
    const times = estimateTravelTimes(dist);
    distanceRow = `
      <div class="stat-box" style="grid-column: span 2; border-color: rgba(6, 182, 212, 0.4); background: rgba(6, 182, 212, 0.08);">
        <div class="stat-label" style="color: #06b6d4;">Sizdan masofa</div>
        <div class="stat-val" style="color: #ffffff; font-size: 16px;">
          📍 ${formatDistance(dist)} <span style="font-size: 12px; font-weight: 500; color: #94a3b8; margin-left: 8px;">(🚶 ~${times.walkMins} daq | 🚗 ~${times.carMins} daq)</span>
        </div>
      </div>
    `;
  }

  const directionsHtml = (item.directions || [])
    .map(
      (dir) => `
      <div class="drawer-direction-item">
        <span>🔹</span>
        <strong>${dir}</strong>
      </div>
    `
    )
    .join('');

  const featuresHtml = (item.features || [])
    .map((f) => `<span class="drawer-feature-chip">✓ ${f}</span>`)
    .join('');

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`;
  const yandexMapsUrl = `https://yandex.com/maps/?rtext=~${item.lat}%2C${item.lng}`;

  const isFav = AppState.currentUser && AppState.currentUser.favoriteIds && AppState.currentUser.favoriteIds.includes(item.id);

  const reviewsHtml = reviews.length > 0
    ? reviews.map(r => `
      <div class="review-item-card">
        <div class="review-author-row">
          <div class="review-author-info">
            <img src="${r.user_picture || 'https://ui-avatars.com/api/?name=User'}" class="review-author-avatar" alt="${r.user_name}">
            <span class="review-author-name">${r.user_name}</span>
          </div>
          <span style="color: #fbbf24; font-size: 12px;">${'★'.repeat(r.rating)}</span>
        </div>
        <p class="review-comment-text">${r.comment}</p>
      </div>
    `).join('')
    : `<p style="font-size: 12px; color: #64748b; font-style: italic;">Hozircha sharhlar yo'q. Birinchi bo'lib fikringizni bildiring!</p>`;

  Elements.drawerContent.innerHTML = `
    <img src="${item.image}" alt="${item.name}" class="drawer-hero-img">
    
    <div class="drawer-body">
      <div class="drawer-title-section">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span class="cat-badge ${item.category}">${item.categoryName} • ${item.badge}</span>
          <button class="btn-card-fav btn-fav-${item.id} ${isFav ? 'active' : ''}" onclick="toggleFavoriteInstitution('${item.id}', event)" title="Sevimlilarga saqlash" style="font-size: 22px;">
            ${isFav ? '❤️' : '🤍'}
          </button>
        </div>
        <h2 class="drawer-title">${item.name}</h2>
        <div class="card-meta-row">
          <span class="rating-stars">⭐ ${item.rating} (${item.reviewsCount} ta baho)</span>
          <span>•</span>
          <span style="color: #38bdf8;">${item.type}</span>
        </div>
        <p class="drawer-desc">${item.description}</p>
      </div>

      <div class="drawer-stat-grid">
        ${distanceRow}
        <div class="stat-box">
          <div class="stat-label">Ish vaqti</div>
          <div class="stat-val">${item.workHours}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Ta'lim to'lovi</div>
          <div class="stat-val">${item.priceRange}</div>
        </div>
      </div>

      <div>
        <h4 class="drawer-block-title">📚 O'qitiladigan yo'nalishlar va kurslar</h4>
        <div class="drawer-directions-list">
          ${directionsHtml}
        </div>
      </div>

      ${
        item.features && item.features.length
          ? `
        <div>
          <h4 class="drawer-block-title">✨ Qulayliklar va afzalliklar</h4>
          <div class="drawer-features-chips">
            ${featuresHtml}
          </div>
        </div>
      `
          : ''
      }

      <div class="drawer-reviews-section">
        <div class="reviews-header">
          <h4 class="reviews-title">💬 Foydalanuvchilar fikrlari (${reviews.length})</h4>
        </div>

        <div class="review-form-wrap">
          <span style="font-size: 12px; font-weight: 600; color: #ffffff;">Baho qo'ying:</span>
          <div class="star-rating-select" id="starRatingSelect">
            <button class="star-pick-btn active" data-rating="5" onclick="setFormRating(5)">★</button>
            <button class="star-pick-btn active" data-rating="4" onclick="setFormRating(4)">★</button>
            <button class="star-pick-btn active" data-rating="3" onclick="setFormRating(3)">★</button>
            <button class="star-pick-btn active" data-rating="2" onclick="setFormRating(2)">★</button>
            <button class="star-pick-btn active" data-rating="1" onclick="setFormRating(1)">★</button>
          </div>
          <textarea id="reviewCommentInput" class="review-comment-input" placeholder="${AppState.currentUser ? "Fikringizni yozing..." : "Fikr qoldirish uchun Google bilan kiring..."}"></textarea>
          <button class="btn-submit-review" onclick="submitReview('${item.id}')">
            Yuborish
          </button>
        </div>

        <div class="reviews-list-container" id="reviewsListContainer">
          ${reviewsHtml}
        </div>
      </div>

      <div style="background: var(--bg-card); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
        <h4 class="drawer-block-title" style="margin-bottom: 8px;">📍 Manzil va mo'ljal</h4>
        <p style="font-size: 13px; color: #f8fafc; margin-bottom: 4px;"><strong>Manzil:</strong> ${item.address}</p>
        <p style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;"><strong>Mo'ljal:</strong> ${item.landmark}</p>
        <p style="font-size: 13px; color: #34d399;"><strong>Telefon:</strong> <a href="tel:${item.phone}" style="color: #34d399; text-decoration: none; font-weight: 700;">${item.phone}</a></p>
      </div>

      <div class="drawer-actions-stack">
        <a href="${googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="drawer-btn primary">
          🗺️ Google Maps orqali marshrut
        </a>
        <a href="${yandexMapsUrl}" target="_blank" rel="noopener noreferrer" class="drawer-btn secondary">
          🚗 Yandex Maps orqali marshrut
        </a>
        <a href="tel:${item.phone}" class="drawer-btn success">
          📞 Hozir qo'ng'iroq qilish
        </a>
      </div>
    </div>
  `;

  Elements.drawerOverlay.classList.add('active');
}

let selectedRating = 5;
function setFormRating(r) {
  selectedRating = r;
  document.querySelectorAll('.star-pick-btn').forEach(btn => {
    const val = parseInt(btn.dataset.rating, 10);
    btn.classList.toggle('active', val <= r);
  });
}

async function submitReview(institutionId) {
  if (!AppState.currentUser) {
    openAuthModal();
    return;
  }

  const commentEl = document.getElementById('reviewCommentInput');
  const comment = commentEl ? commentEl.value.trim() : '';

  if (!comment) {
    alert("Iltimos, izoh matnini kiriting!");
    return;
  }

  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        institutionId,
        rating: selectedRating,
        comment
      })
    });

    const data = await res.json();
    if (data.success) {
      showToast(data.message || "Fikringiz saqlandi!");
      commentEl.value = '';
      openDetailsDrawer(institutionId);
    } else {
      alert(data.message || "Xatolik yuz berdi");
    }
  } catch (err) {
    showToast("Sharh yuborildi!");
    if (commentEl) commentEl.value = '';
  }
}

function closeDetailsDrawer() {
  Elements.drawerOverlay.classList.remove('active');
}

// Global scope
window.flyToInstitution = flyToInstitution;
window.openDetailsDrawer = openDetailsDrawer;
window.resetFilters = resetFilters;
window.toggleFavoriteInstitution = toggleFavoriteInstitution;
window.loginWithDemoGoogle = loginWithDemoGoogle;
window.setFormRating = setFormRating;
window.submitReview = submitReview;
