// api.js — data layer: geocoding + weather fetching

const GEO_URL   = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

/**
 * Geocode a city name → { name, country, latitude, longitude }
 * Throws a descriptive Error on failure or no results.
 */
export async function geocodeCity(cityName) {
  const url = `${GEO_URL}?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding failed (HTTP ${res.status})`);
  const data = await res.json();
  if (!data.results?.length) throw new Error(`City "${cityName}" not found. Try a different spelling.`);
  const r = data.results[0];
  return {
    name:      r.name,
    country:   r.country ?? '',
    latitude:  r.latitude,
    longitude: r.longitude,
  };
}

/**
 * Fetch current weather + hourly for the next 24h for one location.
 * Returns a clean object; never returns raw API shape.
 */
export async function fetchWeather({ latitude, longitude }) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: [
      'temperature_2m',
      'apparent_temperature',
      'relative_humidity_2m',
      'wind_speed_10m',
      'wind_direction_10m',
      'weather_code',
      'is_day',
      'precipitation',
    ].join(','),
    hourly: 'temperature_2m,weather_code',
    forecast_days: 1,
    timezone: 'auto',
  });

  const res = await fetch(`${WEATHER_URL}?${params}`);
  if (!res.ok) throw new Error(`Weather fetch failed (HTTP ${res.status})`);
  const data = await res.json();

  const c = data.current;
  return {
    temperature:       c.temperature_2m,
    feelsLike:         c.apparent_temperature,
    humidity:          c.relative_humidity_2m,
    windSpeed:         c.wind_speed_10m,
    windDirection:     c.wind_direction_10m,
    weatherCode:       c.weather_code,
    isDay:             c.is_day,
    precipitation:     c.precipitation,
    hourlyTimes:       data.hourly?.time       ?? [],
    hourlyTemps:       data.hourly?.temperature_2m ?? [],
    hourlyCodes:       data.hourly?.weather_code   ?? [],
    timezone:          data.timezone,
  };
}

/**
 * Geocode + fetch weather for a single city name in one call.
 */
export async function getCity(cityName) {
  const geo     = await geocodeCity(cityName);
  const weather = await fetchWeather(geo);
  return { ...geo, ...weather };
}

/**
 * Load multiple cities in parallel with Promise.all.
 * Returns an array; failed cities are returned as Error objects (not thrown).
 */
export async function getCities(cityNames) {
  const results = await Promise.all(
    cityNames.map(name =>
      getCity(name).catch(err => ({ error: true, name, message: err.message }))
    )
  );
  return results;
}
