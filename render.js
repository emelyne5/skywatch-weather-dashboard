// render.js — display layer: build DOM from clean data objects

/**
 * WMO weather interpretation codes → label + emoji
 * https://open-meteo.com/en/docs#weathervariables
 */
export function interpretCode(code, isDay = 1) {
  const map = {
    0:  { label: 'Clear sky',           icon: isDay ? '☀️' : '🌙' },
    1:  { label: 'Mainly clear',         icon: isDay ? '🌤' : '🌙' },
    2:  { label: 'Partly cloudy',        icon: '⛅' },
    3:  { label: 'Overcast',             icon: '☁️' },
    45: { label: 'Foggy',               icon: '🌫' },
    48: { label: 'Icy fog',             icon: '🌫' },
    51: { label: 'Light drizzle',       icon: '🌦' },
    53: { label: 'Drizzle',             icon: '🌦' },
    55: { label: 'Heavy drizzle',       icon: '🌧' },
    61: { label: 'Light rain',          icon: '🌧' },
    63: { label: 'Rain',                icon: '🌧' },
    65: { label: 'Heavy rain',          icon: '🌧' },
    71: { label: 'Light snow',          icon: '🌨' },
    73: { label: 'Snow',                icon: '❄️' },
    75: { label: 'Heavy snow',          icon: '❄️' },
    77: { label: 'Snow grains',         icon: '🌨' },
    80: { label: 'Rain showers',        icon: '🌦' },
    81: { label: 'Showers',             icon: '🌧' },
    82: { label: 'Violent showers',     icon: '⛈' },
    85: { label: 'Snow showers',        icon: '🌨' },
    86: { label: 'Heavy snow showers',  icon: '❄️' },
    95: { label: 'Thunderstorm',        icon: '⛈' },
    96: { label: 'Thunderstorm + hail', icon: '⛈' },
    99: { label: 'Thunderstorm + hail', icon: '⛈' },
  };
  return map[code] ?? { label: 'Unknown', icon: '🌡' };
}

/** Temp → CSS accent colour */
export function tempColor(temp) {
  if (temp >= 35) return '#ff6b35';
  if (temp >= 25) return '#ffaa00';
  if (temp >= 15) return '#00d4ff';
  if (temp >= 5)  return '#7ecfff';
  return '#a0c4ff';
}

/** Compass direction from degrees */
export function windDir(deg) {
  const dirs = ['N','NE','E','SE','S','SW','W','NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/**
 * Build and return a city card element.
 * @param {object} city — clean city data object
 * @param {Set}    favs — Set of favourite city names
 * @param {object} callbacks — { onFav, onDetail }
 */
export function buildCard(city, favs, { onFav, onDetail }) {
  const { label, icon } = interpretCode(city.weatherCode, city.isDay);
  const color = tempColor(city.temperature);
  const isFav = favs.has(city.name);

  const card = document.createElement('div');
  card.className = 'city-card';
  card.style.setProperty('--card-accent', color);
  card.dataset.temp = city.temperature;
  card.dataset.city = city.name;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `View details for ${city.name}`);

  card.innerHTML = `
    <div class="card-top">
      <div>
        <div class="card-city">${city.name}</div>
        <div class="card-country">${city.country}</div>
      </div>
      <button class="fav-toggle ${isFav ? 'active' : ''}" aria-label="${isFav ? 'Remove from' : 'Add to'} favorites" data-name="${city.name}">
        ${isFav ? '★' : '☆'}
      </button>
    </div>
    <div class="card-temp">${Math.round(city.temperature)}°</div>
    <div class="card-condition"><span class="card-condition-icon">${icon}</span>${label}</div>
    <div class="card-stats">
      <div class="stat">
        <div class="stat-label">Humidity</div>
        <div class="stat-value">${city.humidity}%</div>
      </div>
      <div class="stat">
        <div class="stat-label">Wind</div>
        <div class="stat-value">${Math.round(city.windSpeed)} km/h ${windDir(city.windDirection)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Feels like</div>
        <div class="stat-value">${Math.round(city.feelsLike)}°C</div>
      </div>
      <div class="stat">
        <div class="stat-label">Rain</div>
        <div class="stat-value">${city.precipitation} mm</div>
      </div>
    </div>
  `;

  // Open detail on card click (not on fav toggle)
  card.addEventListener('click', e => {
    if (!e.target.closest('.fav-toggle')) onDetail(city);
  });
  card.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.fav-toggle')) {
      e.preventDefault();
      onDetail(city);
    }
  });

  // Fav toggle
  card.querySelector('.fav-toggle').addEventListener('click', e => {
    e.stopPropagation();
    onFav(city.name);
  });

  return card;
}

/**
 * Build and return the detail view HTML string for a city.
 */
export function buildDetail(city, favs, { onFav }) {
  const { label, icon } = interpretCode(city.weatherCode, city.isDay);
  const color = tempColor(city.temperature);
  const isFav = favs.has(city.name);

  // Build hourly row — next 12 slots
  const now = new Date();
  const hourlyItems = city.hourlyTimes
    .map((t, i) => ({ time: new Date(t), temp: city.hourlyTemps[i], code: city.hourlyCodes[i] }))
    .filter(h => h.time >= now)
    .slice(0, 12)
    .map((h, i) => {
      const { icon: hIcon } = interpretCode(h.code);
      const label = i === 0 ? 'Now' : h.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="hourly-item ${i === 0 ? 'current' : ''}">
          <div class="hourly-time">${label}</div>
          <div class="hourly-icon">${hIcon}</div>
          <div class="hourly-temp">${Math.round(h.temp)}°</div>
        </div>`;
    })
    .join('');

  return `
    <div class="detail-hero" style="--card-accent: ${color}">
      <div class="detail-top">
        <div>
          <div class="detail-city">${city.name}</div>
          <div class="detail-coords">${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}° · ${city.timezone ?? ''}</div>
        </div>
        <div class="detail-temp-block">
          <div class="detail-temp" style="color:${color}">${Math.round(city.temperature)}°C</div>
          <div class="detail-feels">Feels like ${Math.round(city.feelsLike)}°C</div>
        </div>
      </div>
      <div class="detail-condition">${icon} ${label} · ${city.country}</div>
      <div class="detail-grid">
        <div class="detail-stat"><div class="stat-label">Humidity</div><div class="stat-value">${city.humidity}%</div></div>
        <div class="detail-stat"><div class="stat-label">Wind speed</div><div class="stat-value">${Math.round(city.windSpeed)} km/h</div></div>
        <div class="detail-stat"><div class="stat-label">Wind dir</div><div class="stat-value">${windDir(city.windDirection)} (${city.windDirection}°)</div></div>
        <div class="detail-stat"><div class="stat-label">Precipitation</div><div class="stat-value">${city.precipitation} mm</div></div>
        <div class="detail-stat"><div class="stat-label">Time of day</div><div class="stat-value">${city.isDay ? '☀ Day' : '🌙 Night'}</div></div>
        <div class="detail-stat"><div class="stat-label">Latitude</div><div class="stat-value">${city.latitude.toFixed(3)}°</div></div>
      </div>
    </div>
    <div class="detail-hero hourly-section">
      <div class="hourly-title">Next 12 hours</div>
      <div class="hourly-scroll">${hourlyItems || '<p style="color:var(--text-muted);font-size:.85rem">No hourly data</p>'}</div>
    </div>
    <div style="margin-top:1rem;display:flex;justify-content:flex-end">
      <button class="fav-toggle-detail retry-btn ${isFav ? 'active' : ''}" style="font-size:.9rem;padding:.5rem 1.2rem;border-radius:999px;border:1px solid ${isFav ? 'var(--amber)' : 'var(--border)'};background:none;color:${isFav ? 'var(--amber)' : 'var(--text-muted)'};cursor:pointer;" data-name="${city.name}">
        ${isFav ? '★ Saved to favorites' : '☆ Add to favorites'}
      </button>
    </div>
  `;
}
