// main.js — wiring: state, events, view management

import { getCities, getCity } from './api.js';
import { buildCard, buildDetail } from './render.js';

// ─── DEFAULT CITIES ───────────────────────────────────────────────────────────
const DEFAULT_CITIES = [
  'Kigali', 'London', 'Tokyo', 'New York', 'Sydney', 'Lagos', 'Dubai', 'Paris'
];

// ─── STATE ────────────────────────────────────────────────────────────────────
const state = {
  cities:      [],   // array of clean city data objects
  favorites:   new Set(JSON.parse(localStorage.getItem('skywatch-favs') ?? '[]')),
  activeFilter: 'all',
  currentView: 'dashboard',
  detailCity:  null,
};

// ─── DOM REFS ─────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const cityGrid      = $('city-grid');
const loadingState  = $('loading-state');
const errorState    = $('error-state');
const errorMessage  = $('error-message');
const emptyState    = $('empty-state');
const favoritesGrid = $('favorites-grid');
const emptyFavs     = $('empty-favorites');
const favCount      = $('fav-count');
const searchInput   = $('city-input');
const searchBtn     = $('search-btn');
const searchError   = $('search-error');
const backBtn       = $('back-btn');
const detailContent = $('detail-content');
const retryBtn      = $('retry-btn');

// ─── VIEW MANAGEMENT ─────────────────────────────────────────────────────────
function showView(name) {
  state.currentView = name;
  document.querySelectorAll('.view').forEach(v => {
    v.classList.remove('active');
    v.hidden = true;
  });
  const target = document.getElementById(`view-${name}`);
  target.hidden = false;
  target.classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === name);
  });
}

// ─── FILTER LOGIC ─────────────────────────────────────────────────────────────
function applyFilter(cities, filter) {
  return cities.filter(c => {
    if (filter === 'hot')      return c.temperature > 25;
    if (filter === 'cold')     return c.temperature < 10;
    if (filter === 'moderate') return c.temperature >= 10 && c.temperature <= 25;
    return true;
  });
}

// ─── RENDER GRID ──────────────────────────────────────────────────────────────
function renderGrid(container, cities) {
  container.innerHTML = '';
  cities.forEach(city => {
    const card = buildCard(city, state.favorites, {
      onFav:    toggleFav,
      onDetail: openDetail,
    });
    container.appendChild(card);
  });
}

// ─── RENDER DASHBOARD ────────────────────────────────────────────────────────
function renderDashboard() {
  const filtered = applyFilter(state.cities, state.activeFilter);
  if (filtered.length === 0) {
    cityGrid.hidden = true;
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
    cityGrid.hidden = false;
    renderGrid(cityGrid, filtered);
  }
}

// ─── RENDER FAVORITES ─────────────────────────────────────────────────────────
function renderFavorites() {
  const favCities = state.cities.filter(c => state.favorites.has(c.name));
  if (favCities.length === 0) {
    favoritesGrid.hidden = true;
    emptyFavs.hidden = false;
  } else {
    emptyFavs.hidden = true;
    favoritesGrid.hidden = false;
    renderGrid(favoritesGrid, favCities);
  }
  favCount.textContent = state.favorites.size;
}

// ─── TOGGLE FAVORITE ─────────────────────────────────────────────────────────
function toggleFav(cityName) {
  if (state.favorites.has(cityName)) {
    state.favorites.delete(cityName);
  } else {
    state.favorites.add(cityName);
  }
  // Persist
  localStorage.setItem('skywatch-favs', JSON.stringify([...state.favorites]));
  favCount.textContent = state.favorites.size;
  renderDashboard();
  if (state.currentView === 'favorites') renderFavorites();
  if (state.currentView === 'detail' && state.detailCity) openDetail(state.detailCity);
}

// ─── OPEN DETAIL ─────────────────────────────────────────────────────────────
function openDetail(city) {
  state.detailCity = city;
  showView('detail');
  detailContent.innerHTML = buildDetail(city, state.favorites, { onFav: toggleFav });

  // Wire fav toggle in detail view
  detailContent.querySelector('.fav-toggle-detail')?.addEventListener('click', () => {
    toggleFav(city.name);
  });
}

// ─── LOAD INITIAL DATA ────────────────────────────────────────────────────────
async function loadInitialCities() {
  loadingState.hidden = false;
  errorState.hidden   = true;
  cityGrid.hidden     = true;

  try {
    const results = await getCities(DEFAULT_CITIES);
    // Keep only successful results, transform into clean objects
    state.cities = results
      .filter(r => !r.error)
      .map(r => ({ ...r }));

    loadingState.hidden = true;
    renderDashboard();
    renderFavorites();
  } catch (err) {
    loadingState.hidden  = false;
    loadingState.hidden  = true;
    errorState.hidden    = false;
    errorMessage.textContent = `Failed to load weather data: ${err.message}`;
  }
}

// ─── SEARCH ───────────────────────────────────────────────────────────────────
// Debounced to avoid firing on every keystroke
let debounceTimer;

async function handleSearch() {
  const query = searchInput.value.trim();
  if (!query) { searchError.textContent = 'Please enter a city name.'; return; }
  searchError.textContent = '';

  // Check if already in the list
  const already = state.cities.find(c => c.name.toLowerCase() === query.toLowerCase());
  if (already) {
    openDetail(already);
    return;
  }

  searchBtn.textContent = '…';
  searchBtn.disabled = true;

  try {
    const city = await getCity(query);
    // Add to cities list if not present
    if (!state.cities.find(c => c.name === city.name)) {
      state.cities.unshift(city);
    }
    openDetail(city);
    renderDashboard();
    searchInput.value = '';
  } catch (err) {
    searchError.textContent = err.message;
  } finally {
    searchBtn.textContent = 'Search';
    searchBtn.disabled = false;
  }
}

// ─── EVENTS ───────────────────────────────────────────────────────────────────
searchBtn.addEventListener('click', handleSearch);

searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSearch();
});

// Debounced live search hint (clears error as user types)
searchInput.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (searchInput.value.trim() === '') searchError.textContent = '';
  }, 300);
});

backBtn.addEventListener('click', () => {
  showView('dashboard');
  state.detailCity = null;
});

retryBtn.addEventListener('click', loadInitialCities);

// Filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeFilter = btn.dataset.filter;
    renderDashboard();
  });
});

// Nav buttons
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    if (view === 'favorites') renderFavorites();
    showView(view);
  });
});

// ─── INIT ─────────────────────────────────────────────────────────────────────
favCount.textContent = state.favorites.size;
loadInitialCities();
