/**
 * Service Worker — DELTA ERP
 *
 * Стратегии кэширования:
 *   /api/*  GET        → NetworkFirst  (свежие данные; при оффлайне — кэш)
 *   /uploads/*         → CacheFirst    (медиафайлы редко меняются)
 *   навигация (HTML)   → NetworkFirst  → fallback /index.html из кэша
 *   JS / CSS / шрифты  → StaleWhileRevalidate
 */

const VERSION    = 'v1'
const SHELL      = `delta-shell-${VERSION}`
const API_CACHE  = `delta-api-${VERSION}`
const FILE_CACHE = `delta-files-${VERSION}`

const ALL_CACHES = [SHELL, API_CACHE, FILE_CACHE]

// Файлы app-shell, которые кэшируются при установке SW
const PRECACHE = [
    '/',
    '/index.html',
]

// ─── Install ───────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL)
            .then(cache => cache.addAll(PRECACHE))
            .then(() => self.skipWaiting())   // активируем SW немедленно
    )
})

// ─── Activate ──────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(k => !ALL_CACHES.includes(k))
                    .map(k => caches.delete(k))          // удаляем старые кэши
            ))
            .then(() => self.clients.claim())            // берём управление сразу
    )
})

// ─── Fetch ─────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
    const { request } = event
    const url = new URL(request.url)

    // Игнорируем не-GET мутации — они обрабатываются fetchWithQueue.js в клиенте
    if (request.method !== 'GET') return

    // Игнорируем chrome-extension и прочее
    if (!['http:', 'https:'].includes(url.protocol)) return

    // 1. API GET → NetworkFirst (TTL-кэш 24 ч)
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(networkFirst(request, API_CACHE, 4000))
        return
    }

    // 2. Загруженные файлы → CacheFirst
    if (url.pathname.startsWith('/uploads/')) {
        event.respondWith(cacheFirst(request, FILE_CACHE))
        return
    }

    // 3. Навигация (HTML-страницы) → NetworkFirst → fallback на /index.html
    if (request.mode === 'navigate') {
        event.respondWith(
            networkFirst(request, SHELL, 4000)
                .catch(() => caches.match('/index.html'))
        )
        return
    }

    // 4. Статика (JS, CSS, шрифты, иконки) → StaleWhileRevalidate
    event.respondWith(staleWhileRevalidate(request, SHELL))
})

// ─── Background Sync ────────────────────────────────────────────────────────
// Браузер вызывает sync когда восстанавливается сеть.
// Клиент регистрирует тег 'delta-sync' через fetchWithQueue.js.
self.addEventListener('sync', (event) => {
    if (event.tag === 'delta-sync') {
        // Оповещаем клиент — тот сам выполнит flush() через fetchWithQueue.js
        event.waitUntil(
            self.clients.matchAll().then(clients =>
                clients.forEach(c => c.postMessage({ type: 'SYNC_REQUESTED' }))
            )
        )
    }
})

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * NetworkFirst: пробуем сеть (с таймаутом), при неудаче — кэш.
 */
async function networkFirst(request, cacheName, timeoutMs) {
    const cache = await caches.open(cacheName)

    try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)

        const response = await fetch(request.clone(), { signal: controller.signal })
        clearTimeout(timer)

        if (response.ok) {
            cache.put(request, response.clone())   // обновляем кэш
        }
        return response

    } catch {
        const cached = await cache.match(request)
        if (cached) return cached

        // Нет ни сети, ни кэша
        return new Response(
            JSON.stringify({ error: 'Нет подключения и данных в кэше' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
        )
    }
}

/**
 * CacheFirst: отдаём из кэша, при промахе — сеть (и кладём в кэш).
 */
async function cacheFirst(request, cacheName) {
    const cache  = await caches.open(cacheName)
    const cached = await cache.match(request)
    if (cached) return cached

    const response = await fetch(request.clone())
    if (response.ok) cache.put(request, response.clone())
    return response
}

/**
 * StaleWhileRevalidate: отдаём кэш немедленно, в фоне обновляем.
 */
async function staleWhileRevalidate(request, cacheName) {
    const cache  = await caches.open(cacheName)
    const cached = await cache.match(request)

    // Запрос к сети идёт параллельно
    const fetchPromise = fetch(request.clone()).then(response => {
        if (response.ok) cache.put(request, response.clone())
        return response
    }).catch(() => null)

    return cached ?? await fetchPromise
}
