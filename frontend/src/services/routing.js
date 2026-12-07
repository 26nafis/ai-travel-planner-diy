const OSRM_HOST = (import.meta.env.VITE_OSRM_BASE_URL || 'https://router.project-osrm.org').replace(/\/+$/, '');
const OSRM_BASE_URL = `${OSRM_HOST}/route/v1/driving`;
const REQUEST_GAP_MS = 1100;
const REQUEST_TIMEOUT_MS = 12000;
const MAX_TRANSIENT_RETRIES = 1;
const MAX_RETRY_WAIT_MS = 10000;
const routeCache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

function validPoint(point) {
  return Number.isFinite(point?.lat) && Number.isFinite(point?.lng)
    && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

function cacheKey(points) {
  return points.map(({ lat, lng }) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(retryAfter) {
  const seconds = Number(retryAfter);
  const requestedMs = Number.isFinite(seconds)
    ? seconds * 1000
    : (Date.parse(retryAfter || '') - Date.now());
  return Math.max(REQUEST_GAP_MS, Number.isFinite(requestedMs) ? requestedMs : 1600);
}

async function requestRoute(url) {
  let attempt = 0;
  while (attempt <= MAX_TRANSIENT_RETRIES) {
    const gap = Math.max(0, REQUEST_GAP_MS - (Date.now() - lastRequestAt));
    if (gap) await wait(gap);
    lastRequestAt = Date.now();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (response.ok) return await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Layanan rute tidak merespons tepat waktu.');
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }

    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= MAX_TRANSIENT_RETRIES) {
      throw new Error(`Layanan rute merespons ${response.status}.`);
    }
    const delay = retryDelay(response.headers.get('Retry-After'));
    if (delay > MAX_RETRY_WAIT_MS) throw new Error(`Layanan rute merespons ${response.status}.`);
    await wait(delay);
    attempt += 1;
  }
  throw new Error('Layanan rute tidak tersedia.');
}

/** Fetch a driving route from the public OSRM demo; requests are serialized and cached. */
export function getDrivingRoute(points) {
  if (!Array.isArray(points) || points.length < 2 || points.some((point) => !validPoint(point))) {
    return Promise.reject(new Error('Rute membutuhkan minimal dua titik dengan koordinat yang valid.'));
  }
  const key = cacheKey(points);
  if (routeCache.has(key)) return routeCache.get(key);

  const request = queue.then(async () => {
    const path = points.map(({ lat, lng }) => `${lng},${lat}`).join(';');
    const url = `${OSRM_BASE_URL}/${path}?overview=full&geometries=geojson&steps=false&alternatives=false`;
    const payload = await requestRoute(url);
    const route = payload.routes?.[0];
    if (payload.code !== 'Ok' || route?.geometry?.type !== 'LineString'
      || !Array.isArray(route.geometry.coordinates) || route.geometry.coordinates.length < 2
      || !Number.isFinite(route.distance) || route.distance < 0
      || !Number.isFinite(route.duration) || route.duration < 0) {
      throw new Error('Rute jalan untuk titik ini tidak ditemukan.');
    }
    return {
      geometry: route.geometry,
      distanceKm: route.distance / 1000,
      durationMinutes: Math.round(route.duration / 60),
    };
  });

  // Keep later requests flowing after a failed request, while caching in-flight work.
  queue = request.catch(() => undefined);
  routeCache.set(key, request);
  if (routeCache.size > 48) routeCache.delete(routeCache.keys().next().value);
  request.catch(() => routeCache.delete(key));
  return request;
}
