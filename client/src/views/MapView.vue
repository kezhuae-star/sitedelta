<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// ── Auth ──────────────────────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('token') }
function authHeader() { return { Authorization: `Bearer ${getToken()}` } }

async function apiFetch(url) {
    const res = await fetch(url, { headers: authHeader() })
    if (!res.ok) return []
    return res.json()
}

// ── Поиск по карте ────────────────────────────────────────────────────────────
const searchQuery       = ref('')
const searchSuggestions = ref([])
const searchOpen        = ref(false)
const searchLoading     = ref(false)
let   searchTimer       = null
let   searchMarker      = null   // временная метка найденного места

async function fetchSearchSuggestions(q) {
    if (!q || q.length < 2) { searchSuggestions.value = []; searchOpen.value = false; return }
    searchLoading.value = true
    try {
        const res  = await fetch(`/api/suggest/address?q=${encodeURIComponent(q)}`, {
            headers: authHeader(),
        })
        const data = await res.json()
        searchSuggestions.value = Array.isArray(data) ? data : []
        searchOpen.value = searchSuggestions.value.length > 0
    } catch {
        searchSuggestions.value = []
    } finally {
        searchLoading.value = false
    }
}

function onSearchInput(e) {
    searchQuery.value = e.target.value
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => fetchSearchSuggestions(searchQuery.value), 300)
}

function selectSearchResult(s) {
    searchQuery.value = s.value
    searchOpen.value  = false
    searchSuggestions.value = []
    if (s.lat && s.lng && map) {
        // Убрать старую временную метку
        if (searchMarker) { map.removeLayer(searchMarker); searchMarker = null }
        // Пульсирующая временная метка
        const icon = L.divIcon({
            className: '',
            html: `<div class="search-pin"><div class="search-pin-pulse"></div><div class="search-pin-dot"></div></div>`,
            iconSize:   [40, 40],
            iconAnchor: [20, 20],
        })
        searchMarker = L.marker([s.lat, s.lng], { icon, interactive: false }).addTo(map)
        map.flyTo([s.lat, s.lng], 15, { duration: 1.2 })
        // Убрать через 8 секунд
        setTimeout(() => {
            if (searchMarker) { map.removeLayer(searchMarker); searchMarker = null }
        }, 8000)
    }
}

function clearSearch() {
    searchQuery.value = ''
    searchSuggestions.value = []
    searchOpen.value = false
    if (searchMarker && map) { map.removeLayer(searchMarker); searchMarker = null }
}

// Закрыть дропдаун при клике вне поля
function onSearchDocClick(e) {
    if (!e.target.closest('.map-search-box')) {
        searchOpen.value = false
    }
}


// ── State ─────────────────────────────────────────────────────────────────────
const projects     = ref([])
const loading      = ref(true)
const saving       = ref(false)
const filterStatus = ref('all')
const searchQ      = ref('')
const toast        = ref(null)
let   toastTimer   = null

// Детальная панель
const selected       = ref(null)   // выбранный проект
const detailTab      = ref('info') // 'info' | 'tasks' | 'permits' | 'ks2'
const detailLoading  = ref(false)
const detailTasks    = ref([])
const detailPermits  = ref([])
const detailKs2      = ref([])
const detailMaterials= ref([])

const STATUS_OPTIONS = ['В работе', 'На паузе', 'Завершён']
const STATUS_COLORS  = {
    'В работе': '#22c55e',
    'На паузе': '#f59e0b',
    'Завершён':  '#0ea5e9',
}

const TASK_STATUS_COLOR = {
    'Выполнено':   '#22c55e',
    'В работе':    '#0ea5e9',
    'На паузе':    '#f59e0b',
    'Отменено':    '#94a3b8',
}

const PERMIT_STATUS_COLOR = {
    'Активный':   '#22c55e',
    'Закрыт':     '#94a3b8',
    'Просрочен':  '#ef4444',
}

const withCoords    = computed(() => projects.value.filter(p => p.lat && p.lng))
const withoutCoords = computed(() => projects.value.filter(p => !p.lat || !p.lng))

const filtered = computed(() => {
    let list = withCoords.value
    if (filterStatus.value !== 'all') list = list.filter(p => p.status === filterStatus.value)
    const q = searchQ.value.toLowerCase()
    if (q) list = list.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        p.address?.toLowerCase().includes(q)
    )
    return list
})

// ── Detail panel ──────────────────────────────────────────────────────────────
async function openDetail(project) {
    selected.value   = project
    detailTab.value  = 'info'
    detailLoading.value = true
    detailTasks.value = []
    detailPermits.value = []
    detailKs2.value  = []
    detailMaterials.value = []

    // Погода и данные проекта — параллельно
    fetchWeather(project.lat, project.lng)

    try {
        const [tasks, permits, ks2list, mats] = await Promise.all([
            apiFetch('/api/tasks'),
            apiFetch('/api/permits'),
            apiFetch('/api/ks2').catch(() => []),
            apiFetch('/api/materials'),
        ])
        detailTasks.value     = tasks.filter(t  => String(t.project_id)  === String(project.id))
        detailPermits.value   = permits.filter(p => String(p.project_id) === String(project.id))
        detailKs2.value       = Array.isArray(ks2list) ? ks2list.filter(k => String(k.project_id) === String(project.id)) : []
        detailMaterials.value = mats.filter(m  => String(m.project_id)   === String(project.id))
    } finally {
        detailLoading.value = false
    }
}

function closeDetail() {
    selected.value = null
}

// Статистика задач
const tasksDone    = computed(() => detailTasks.value.filter(t => t.status === 'Выполнено').length)
const tasksTotal   = computed(() => detailTasks.value.length)
const taskProgress = computed(() => tasksTotal.value ? Math.round(tasksDone.value / tasksTotal.value * 100) : 0)

// КС-2 итог
const ks2Total = computed(() =>
    detailKs2.value.reduce((s, k) => s + Number(k.total_amount || 0), 0)
)

// ── Погода (Open-Meteo — бесплатно, без ключа) ───────────────────────────────
const weather        = ref(null)
const weatherLoading = ref(false)

const WMO = {
    0:  { label: 'Ясно',                   icon: '☀️'  },
    1:  { label: 'Преим. ясно',            icon: '🌤️' },
    2:  { label: 'Переменная облачность',  icon: '⛅'  },
    3:  { label: 'Пасмурно',               icon: '☁️'  },
    45: { label: 'Туман',                  icon: '🌫️' },
    48: { label: 'Туман с инеем',          icon: '🌫️' },
    51: { label: 'Слабая морось',          icon: '🌦️' },
    53: { label: 'Морось',                 icon: '🌦️' },
    55: { label: 'Сильная морось',         icon: '🌧️' },
    61: { label: 'Слабый дождь',           icon: '🌧️' },
    63: { label: 'Дождь',                  icon: '🌧️' },
    65: { label: 'Сильный дождь',          icon: '🌧️' },
    71: { label: 'Слабый снег',            icon: '🌨️' },
    73: { label: 'Снег',                   icon: '❄️'  },
    75: { label: 'Сильный снег',           icon: '❄️'  },
    77: { label: 'Снежная крупа',          icon: '🌨️' },
    80: { label: 'Ливень',                 icon: '🌧️' },
    81: { label: 'Сильный ливень',         icon: '⛈️' },
    82: { label: 'Очень сильный ливень',   icon: '⛈️' },
    85: { label: 'Снежный ливень',         icon: '🌨️' },
    86: { label: 'Сильный снежный ливень', icon: '❄️'  },
    95: { label: 'Гроза',                  icon: '⛈️' },
    96: { label: 'Гроза с градом',         icon: '⛈️' },
    99: { label: 'Сильная гроза с градом', icon: '⛈️' },
}

async function fetchWeather(lat, lng) {
    weather.value = null
    if (!lat || !lng) return
    weatherLoading.value = true
    try {
        const url = `https://api.open-meteo.com/v1/forecast?` +
            `latitude=${lat}&longitude=${lng}` +
            `&current=temperature_2m,apparent_temperature,weathercode,windspeed_10m,relativehumidity_2m,precipitation` +
            `&timezone=auto&forecast_days=1`
        const res  = await fetch(url)
        const data = await res.json()
        const c    = data.current || {}
        const wmo  = WMO[c.weathercode] || { label: 'Данных нет', icon: '🌡️' }
        weather.value = {
            temp:      Math.round(c.temperature_2m    ?? 0),
            feels:     Math.round(c.apparent_temperature ?? 0),
            wind:      Math.round(c.windspeed_10m     ?? 0),
            humidity:  Math.round(c.relativehumidity_2m ?? 0),
            precip:    Number(c.precipitation ?? 0).toFixed(1),
            icon:      wmo.icon,
            label:     wmo.label,
        }
    } catch {
        weather.value = null
    } finally {
        weatherLoading.value = false
    }
}

// ── Placement mode ────────────────────────────────────────────────────────────
const placingProject = ref(null)
let   previewMarker  = null

function enterPlacementMode(project) {
    closeDetail()
    placingProject.value = project
    if (map) map.getContainer().style.cursor = 'crosshair'
}

function cancelPlacement() {
    placingProject.value = null
    if (map) map.getContainer().style.cursor = ''
    if (previewMarker) { map.removeLayer(previewMarker); previewMarker = null }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function showToast(msg, ok = true) {
    clearTimeout(toastTimer)
    toast.value = { msg, ok }
    toastTimer  = setTimeout(() => { toast.value = null }, 3000)
}

function fmt(n) {
    return Number(n || 0).toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' ₽'
}

function fmtDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

// ── Save coords ───────────────────────────────────────────────────────────────
async function saveCoords(project, lat, lng) {
    saving.value = true
    try {
        const res = await fetch(`/api/projects/${project.id}`, {
            method:  'PUT',
            headers: { ...authHeader(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...project, lat, lng }),
        })
        if (!res.ok) throw new Error()
        const p = projects.value.find(x => x.id === project.id)
        if (p) { p.lat = lat; p.lng = lng }
        showToast(`📍 «${project.name}» размещён`)
        return true
    } catch {
        showToast('Ошибка сохранения', false)
        return false
    } finally {
        saving.value = false
    }
}

async function removeFromMap(project) {
    if (!confirm(`Убрать «${project.name}» с карты?`)) return
    const ok = await saveCoords(project, null, null)
    if (ok) {
        const id = String(project.id)
        if (markersMap[id]) { map.removeLayer(markersMap[id]); delete markersMap[id] }
        if (selected.value?.id === project.id) selected.value = null
    }
}

// ── Leaflet ───────────────────────────────────────────────────────────────────
let map = null
const mapEl      = ref(null)
const markersMap = {}

function markerIcon(project) {
    const color = STATUS_COLORS[project.status] || '#94a3b8'
    const isSelected = selected.value?.id === project.id
    return L.divIcon({
        className: '',
        html: `<div class="map-pin${isSelected ? ' map-pin--selected' : ''}" style="background:${color}">
                   <span>${project.name[0]}</span>
               </div>`,
        iconSize:   [34, 34],
        iconAnchor: [17, 17],
        popupAnchor:[0, -22],
    })
}

function previewIcon() {
    return L.divIcon({
        className: '',
        html: `<div class="map-pin map-pin--preview"><span>?</span></div>`,
        iconSize:   [34, 34],
        iconAnchor: [17, 17],
    })
}

function addMarker(p) {
    if (!p?.lat || !p?.lng || !map) return
    const id = String(p.id)
    if (markersMap[id]) map.removeLayer(markersMap[id])

    const marker = L.marker([p.lat, p.lng], { icon: markerIcon(p), draggable: true })
        .on('click', () => { openDetail(p); refreshMarkerIcons() })
        .on('dragend', async (e) => {
            const { lat, lng } = e.target.getLatLng()
            await saveCoords(p, lat, lng)
        })

    marker.addTo(map)
    markersMap[id] = marker
}

function refreshMarkerIcons() {
    // Обновить иконки чтобы показать выделение
    filtered.value.forEach(p => {
        const m = markersMap[String(p.id)]
        if (m) m.setIcon(markerIcon(p))
    })
}

watch(selected, () => refreshMarkerIcons())

function syncMarkers() {
    if (!map) return
    Object.keys(markersMap).forEach(id => {
        if (!filtered.value.find(p => String(p.id) === id)) {
            map.removeLayer(markersMap[id])
            delete markersMap[id]
        }
    })
    filtered.value.forEach(p => {
        if (!markersMap[String(p.id)]) addMarker(p)
    })
}

function flyTo(p) {
    if (!map || !p.lat) return
    map.flyTo([p.lat, p.lng], 14, { duration: 1 })
    setTimeout(() => openDetail(p), 400)
}

function initMap() {
    if (!mapEl.value || map) return

    map = L.map(mapEl.value, { center: [52.29, 104.29], zoom: 7 })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
    }).addTo(map)

    // Клик по пустому месту карты
    map.on('click', async (e) => {
        if (placingProject.value) {
            const { lat, lng } = e.latlng
            const project = placingProject.value
            cancelPlacement()
            const ok = await saveCoords(project, lat, lng)
            if (ok) addMarker(projects.value.find(p => p.id === project.id))
        } else {
            closeDetail()
        }
    })

    map.on('mousemove', (e) => {
        if (!placingProject.value) return
        if (!previewMarker) {
            previewMarker = L.marker(e.latlng, { icon: previewIcon(), interactive: false }).addTo(map)
        } else {
            previewMarker.setLatLng(e.latlng)
        }
    })
}

watch(filtered, syncMarkers)

// ── Init ─────────────────────────────────────────────────────────────────────
onMounted(async () => {
    try {
        projects.value = await apiFetch('/api/projects')
    } finally {
        loading.value = false
    }
    setTimeout(() => { initMap(); syncMarkers() }, 50)
    document.addEventListener('mousedown', onSearchDocClick)
})

onUnmounted(() => {
    cancelPlacement()
    if (map) { map.remove(); map = null }
    document.removeEventListener('mousedown', onSearchDocClick)
    if (searchMarker && map) { map.removeLayer(searchMarker); searchMarker = null }
})
</script>

<template>
<div class="map-page">

    <!-- ════════════════════════════════════════════════════════════════════
         ЛЕВАЯ ПАНЕЛЬ — список проектов
    ═══════════════════════════════════════════════════════════════════════ -->
    <div class="map-sidebar">
        <div class="sidebar-head">
            <h2>Карта объектов</h2>
            <div class="map-stat">
                <span class="stat-on">{{ withCoords.length }} на карте</span>
                <span v-if="withoutCoords.length" class="stat-off"> · {{ withoutCoords.length }} без адреса</span>
            </div>
        </div>

        <input v-model="searchQ" class="map-search" placeholder="Поиск объекта…" />

        <div class="status-filters">
            <button :class="{ active: filterStatus === 'all' }" @click="filterStatus = 'all'">Все</button>
            <button
                v-for="s in STATUS_OPTIONS" :key="s"
                :class="{ active: filterStatus === s }"
                :style="filterStatus === s ? { background: STATUS_COLORS[s], color:'white', borderColor: STATUS_COLORS[s] } : {}"
                @click="filterStatus = s"
            >{{ s }}</button>
        </div>

        <!-- Объекты на карте -->
        <div v-if="loading" class="list-state">Загрузка…</div>
        <div v-else class="project-list">
            <div v-if="!filtered.length" class="list-state">Нет объектов на карте</div>
            <div
                v-for="p in filtered" :key="p.id"
                class="proj-item"
                :class="{ 'proj-item--active': selected?.id === p.id }"
                @click="flyTo(p)"
            >
                <div class="proj-dot" :style="{ background: STATUS_COLORS[p.status] || '#94a3b8' }" />
                <div class="proj-info">
                    <div class="proj-name">{{ p.name }}</div>
                    <div class="proj-addr">{{ p.address || '—' }}</div>
                </div>
                <button class="btn-remove-map" title="Убрать с карты" @click.stop="removeFromMap(p)">✕</button>
            </div>
        </div>

        <!-- Без координат -->
        <div v-if="!loading && withoutCoords.length" class="no-coords-section">
            <div class="no-coords-title">📍 Не размещены ({{ withoutCoords.length }})</div>
            <div class="no-coords-hint">Нажмите «Разместить» и кликните на карту</div>
            <div v-for="p in withoutCoords" :key="p.id" class="no-coords-item">
                <div class="proj-dot" style="background:#cbd5e1" />
                <span class="no-coords-name">{{ p.name }}</span>
                <button
                    class="btn-place"
                    :class="{ 'btn-place--active': placingProject?.id === p.id }"
                    :disabled="saving"
                    @click="placingProject?.id === p.id ? cancelPlacement() : enterPlacementMode(p)"
                >{{ placingProject?.id === p.id ? '✕' : '📍' }}</button>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         КАРТА
    ═══════════════════════════════════════════════════════════════════════ -->
    <div class="map-container">
        <div ref="mapEl" class="leaflet-map" />

        <!-- ── Поиск на карте ── -->
        <div class="map-search-box" :class="{ 'search-active': searchOpen }">
            <div class="msb-input-row">
                <span class="msb-icon">🔍</span>
                <input
                    class="msb-input"
                    :value="searchQuery"
                    placeholder="Поиск города, улицы, адреса…"
                    autocomplete="off"
                    @input="onSearchInput"
                    @focus="searchOpen = searchSuggestions.length > 0"
                    @keydown.escape="clearSearch"
                />
                <span v-if="searchLoading" class="msb-spinner">⟳</span>
                <button v-if="searchQuery" class="msb-clear" @mousedown.prevent="clearSearch">✕</button>
            </div>

            <ul v-if="searchOpen && searchSuggestions.length" class="msb-dropdown">
                <li
                    v-for="s in searchSuggestions"
                    :key="s.value"
                    class="msb-item"
                    @mousedown.prevent="selectSearchResult(s)"
                >
                    <span class="msb-item-icon">{{ s.lat ? '📍' : '🔎' }}</span>
                    <div class="msb-item-body">
                        <span class="msb-item-text">{{ s.value }}</span>
                        <span v-if="s.lat" class="msb-item-coords">
                            {{ Number(s.lat).toFixed(4) }}, {{ Number(s.lng).toFixed(4) }}
                        </span>
                    </div>
                </li>
            </ul>
        </div>

        <!-- Баннер режима размещения -->
        <transition name="fade">
            <div v-if="placingProject" class="placement-banner">
                <span>🎯</span>
                <span>Кликните на карту чтобы разместить <b>«{{ placingProject.name }}»</b></span>
                <button @click="cancelPlacement">Отмена</button>
            </div>
        </transition>

        <!-- Toast -->
        <transition name="fade">
            <div v-if="toast" class="map-toast" :class="toast.ok ? 'toast-ok' : 'toast-err'">
                {{ toast.msg }}
            </div>
        </transition>

        <!-- Легенда -->
        <div class="map-legend">
            <div v-for="(color, label) in STATUS_COLORS" :key="label" class="legend-item">
                <div class="legend-dot" :style="{ background: color }" />
                <span>{{ label }}</span>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ПРАВАЯ ПАНЕЛЬ — детали объекта
    ═══════════════════════════════════════════════════════════════════════ -->
    <transition name="slide-right">
    <div v-if="selected" class="detail-panel">

        <!-- Заголовок -->
        <div class="dp-header">
            <div class="dp-title-row">
                <div>
                    <div class="dp-title">{{ selected.name }}</div>
                    <span
                        class="dp-status"
                        :style="{ background: STATUS_COLORS[selected.status] || '#94a3b8' }"
                    >{{ selected.status }}</span>
                </div>
                <button class="dp-close" @click="closeDetail">✕</button>
            </div>
        </div>

        <!-- Прогресс задач -->
        <div v-if="tasksTotal > 0" class="dp-progress">
            <div class="dp-progress-label">
                Задачи: {{ tasksDone }} / {{ tasksTotal }} выполнено
            </div>
            <div class="dp-progress-bar">
                <div class="dp-progress-fill" :style="{ width: taskProgress + '%' }" />
            </div>
        </div>

        <!-- Табы -->
        <div class="dp-tabs">
            <button :class="{ active: detailTab === 'info' }"    @click="detailTab = 'info'">
                ℹ️ Инфо
            </button>
            <button :class="{ active: detailTab === 'tasks' }"   @click="detailTab = 'tasks'">
                📋 Задачи
                <span v-if="tasksTotal" class="tab-badge">{{ tasksTotal }}</span>
            </button>
            <button :class="{ active: detailTab === 'permits' }" @click="detailTab = 'permits'">
                🔖 Допуски
                <span v-if="detailPermits.length" class="tab-badge">{{ detailPermits.length }}</span>
            </button>
            <button :class="{ active: detailTab === 'ks2' }"     @click="detailTab = 'ks2'">
                📄 КС-2
                <span v-if="detailKs2.length" class="tab-badge">{{ detailKs2.length }}</span>
            </button>
        </div>

        <!-- Контент табов -->
        <div class="dp-body">

            <!-- Загрузка -->
            <div v-if="detailLoading" class="dp-loading">
                <div class="dp-spinner">⟳</div> Загрузка данных…
            </div>

            <!-- ── ИНФО ─────────────────────────────────────────────────── -->
            <div v-else-if="detailTab === 'info'" class="dp-info">
                <div class="info-row">
                    <span class="info-label">📍 Адрес</span>
                    <span class="info-val">{{ selected.address || '—' }}</span>
                </div>
                <div v-if="selected.lat" class="info-row">
                    <span class="info-label">🌐 Координаты</span>
                    <span class="info-val coords-val">{{ Number(selected.lat).toFixed(5) }}, {{ Number(selected.lng).toFixed(5) }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">🏢 Заказчик</span>
                    <span class="info-val">{{ selected.customer || '—' }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">🔧 Тип объекта</span>
                    <span class="info-val">{{ selected.type || '—' }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">👤 Ответственный</span>
                    <span class="info-val">{{ selected.responsible || '—' }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">📅 Начало</span>
                    <span class="info-val">{{ fmtDate(selected.start_date) }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">🏁 Окончание</span>
                    <span class="info-val">{{ fmtDate(selected.end_date) }}</span>
                </div>
                <div v-if="selected.description" class="info-desc">
                    {{ selected.description }}
                </div>

                <!-- Погода на объекте -->
                <div class="weather-block">
                    <div v-if="weatherLoading" class="weather-loading">
                        <span class="dp-spinner">⟳</span> Загрузка погоды…
                    </div>
                    <div v-else-if="weather" class="weather-card">
                        <div class="wc-main">
                            <span class="wc-icon">{{ weather.icon }}</span>
                            <div>
                                <div class="wc-temp">{{ weather.temp > 0 ? '+' : '' }}{{ weather.temp }}°C</div>
                                <div class="wc-label">{{ weather.label }}</div>
                            </div>
                        </div>
                        <div class="wc-chips">
                            <div class="wc-chip">
                                <span class="wcc-icon">🌡️</span>
                                <span>Ощущается {{ weather.feels > 0 ? '+' : '' }}{{ weather.feels }}°</span>
                            </div>
                            <div class="wc-chip">
                                <span class="wcc-icon">💨</span>
                                <span>{{ weather.wind }} км/ч</span>
                            </div>
                            <div class="wc-chip">
                                <span class="wcc-icon">💧</span>
                                <span>{{ weather.humidity }}%</span>
                            </div>
                            <div v-if="Number(weather.precip) > 0" class="wc-chip">
                                <span class="wcc-icon">🌂</span>
                                <span>{{ weather.precip }} мм</span>
                            </div>
                        </div>
                        <div class="wc-source">Источник: Open-Meteo · сейчас</div>
                    </div>
                    <div v-else-if="!selected.lat" class="weather-no-coords">
                        📍 Разместите объект на карте для отображения погоды
                    </div>
                </div>

                <!-- Краткая сводка -->
                <div class="info-summary">
                    <div class="summary-chip">
                        <span class="sc-num">{{ tasksTotal }}</span>
                        <span class="sc-lbl">задач</span>
                    </div>
                    <div class="summary-chip">
                        <span class="sc-num">{{ detailPermits.length }}</span>
                        <span class="sc-lbl">допусков</span>
                    </div>
                    <div class="summary-chip">
                        <span class="sc-num">{{ detailKs2.length }}</span>
                        <span class="sc-lbl">КС-2</span>
                    </div>
                    <div class="summary-chip">
                        <span class="sc-num">{{ detailMaterials.length }}</span>
                        <span class="sc-lbl">материалов</span>
                    </div>
                </div>

                <!-- КС-2 итог -->
                <div v-if="detailKs2.length" class="info-ks2-total">
                    <span>Принято работ по КС-2:</span>
                    <b>{{ fmt(ks2Total) }}</b>
                </div>
            </div>

            <!-- ── ЗАДАЧИ ──────────────────────────────────────────────── -->
            <div v-else-if="detailTab === 'tasks'">
                <div v-if="!detailTasks.length" class="dp-empty">Задач нет</div>
                <div v-else class="task-list">
                    <div v-for="t in detailTasks" :key="t.id" class="task-item">
                        <div
                            class="task-status-dot"
                            :style="{ background: TASK_STATUS_COLOR[t.status] || '#94a3b8' }"
                        />
                        <div class="task-body">
                            <div class="task-title">{{ t.title }}</div>
                            <div class="task-meta">
                                <span class="task-status-chip"
                                    :style="{ color: TASK_STATUS_COLOR[t.status] || '#94a3b8' }">
                                    {{ t.status }}
                                </span>
                                <span v-if="t.responsible" class="task-resp">· {{ t.responsible }}</span>
                                <span v-if="t.end_date" class="task-date">· до {{ fmtDate(t.end_date) }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ── НАРЯДЫ-ДОПУСКИ ─────────────────────────────────────── -->
            <div v-else-if="detailTab === 'permits'">
                <div v-if="!detailPermits.length" class="dp-empty">Нарядов-допусков нет</div>
                <div v-else class="permit-list">
                    <div v-for="p in detailPermits" :key="p.id" class="permit-item">
                        <div class="permit-header">
                            <span class="permit-num">№ {{ p.number }}</span>
                            <span
                                class="permit-status"
                                :style="{ background: PERMIT_STATUS_COLOR[p.status] || '#94a3b8' }"
                            >{{ p.status }}</span>
                        </div>
                        <div class="permit-type">{{ p.type }}</div>
                        <div class="permit-desc">{{ p.work_description }}</div>
                        <div class="permit-meta">
                            <span v-if="p.responsible">👤 {{ p.responsible }}</span>
                            <span v-if="p.start_date">📅 {{ fmtDate(p.start_date) }} — {{ fmtDate(p.end_date) }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- ── КС-2 ───────────────────────────────────────────────── -->
            <div v-else-if="detailTab === 'ks2'">
                <div v-if="!detailKs2.length" class="dp-empty">Актов КС-2 нет</div>
                <div v-else>
                    <div class="ks2-total-row">
                        Итого принято: <b>{{ fmt(ks2Total) }}</b>
                    </div>
                    <div class="ks2-list">
                        <div v-for="k in detailKs2" :key="k.id" class="ks2-item">
                            <div class="ks2-num">№ {{ k.number }}</div>
                            <div class="ks2-meta">
                                <span>{{ fmtDate(k.date) }}</span>
                                <span
                                    class="ks2-status"
                                    :style="{ color: k.status === 'Утверждён' ? '#22c55e' : k.status === 'Отклонён' ? '#ef4444' : '#f59e0b' }"
                                >{{ k.status }}</span>
                            </div>
                            <div class="ks2-amount">{{ fmt(k.total_amount) }}</div>
                            <div v-if="k.contractor" class="ks2-contractor">{{ k.contractor }}</div>
                        </div>
                    </div>
                </div>
            </div>

        </div><!-- dp-body -->
    </div>
    </transition>

</div>
</template>

<style>
/* ── Popup & markers (глобальные) ────────────────────────────────────────── */
.map-popup-wrap .leaflet-popup-content-wrapper {
    border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    padding: 0; overflow: hidden;
}
.map-popup-wrap .leaflet-popup-content { margin: 0; }
.map-popup-wrap .leaflet-popup-tip     { background: white; }

.map-pin {
    width: 34px; height: 34px;
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    display: flex; align-items: center; justify-content: center;
    border: 2px solid white;
    box-shadow: 0 3px 10px rgba(0,0,0,0.25);
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s;
}
.map-pin:hover    { transform: rotate(-45deg) scale(1.15); box-shadow: 0 5px 16px rgba(0,0,0,0.35); }
.map-pin--selected { border-color: #0ea5e9; border-width: 3px; box-shadow: 0 0 0 4px rgba(14,165,233,0.3); }
.map-pin--preview { background: #94a3b8 !important; opacity: 0.6; }
.map-pin span     { transform: rotate(45deg); color: white; font-weight: 700; font-size: 13px; }

/* ── Поисковая временная метка ────────────────────────────────────────────── */
.search-pin {
    width: 40px; height: 40px;
    position: relative;
    display: flex; align-items: center; justify-content: center;
}
.search-pin-dot {
    width: 14px; height: 14px;
    border-radius: 50%;
    background: #6366f1;
    border: 3px solid white;
    box-shadow: 0 2px 8px rgba(99,102,241,0.6);
    position: relative; z-index: 2;
}
.search-pin-pulse {
    position: absolute;
    width: 40px; height: 40px;
    border-radius: 50%;
    background: rgba(99,102,241,0.25);
    animation: search-pulse 1.6s ease-out infinite;
}
@keyframes search-pulse {
    0%   { transform: scale(0.4); opacity: 1; }
    100% { transform: scale(1);   opacity: 0; }
}
</style>

<style scoped>
/* ── Layout ──────────────────────────────────────────────────────────────── */
.map-page {
    display: flex;
    height: 100vh;
    overflow: hidden;
    position: relative;
}

/* ══════════════════════════════════════════════════════════════════════════
   ЛЕВАЯ ПАНЕЛЬ
══════════════════════════════════════════════════════════════════════════ */
.map-sidebar {
    width: 290px; flex-shrink: 0;
    background: var(--c-bg, white);
    border-right: 1px solid var(--c-border, #e2e8f0);
    display: flex; flex-direction: column; overflow: hidden;
    z-index: 10;
}

.sidebar-head {
    padding: 16px 14px 10px;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
}
.sidebar-head h2 { margin: 0 0 2px; font-size: 16px; color: var(--c-text, #1e293b); }
.map-stat     { font-size: 11px; }
.stat-on      { color: #22c55e; font-weight: 600; }
.stat-off     { color: #f59e0b; font-weight: 600; }

.map-search {
    margin: 8px 10px 4px;
    padding: 7px 11px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 9px;
    background: var(--c-bg, white);
    color: var(--c-text, #1e293b);
    font-size: 13px; outline: none;
}
.map-search:focus { border-color: #0ea5e9; }

.status-filters {
    display: flex; gap: 3px;
    padding: 0 10px 6px; flex-wrap: wrap;
}
.status-filters button {
    padding: 3px 9px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 20px; background: transparent;
    color: var(--c-text-soft, #64748b);
    cursor: pointer; font-size: 11px; font-weight: 500; transition: all 0.15s;
}
.status-filters button.active { background: #0ea5e9; color: white; border-color: #0ea5e9; }

.project-list {
    flex: 1; overflow-y: auto; padding: 3px 6px;
}
.list-state { padding: 18px 12px; text-align: center; font-size: 12px; color: var(--c-text-soft, #94a3b8); }

.proj-item {
    display: flex; align-items: center; gap: 7px;
    padding: 8px 7px; border-radius: 9px; cursor: pointer;
    transition: background 0.15s; border: 1px solid transparent;
}
.proj-item:hover    { background: var(--c-bg-secondary, #f8fafc); }
.proj-item--active  { background: #f0f9ff; border-color: #0ea5e9; }
html.dark .proj-item--active { background: #0c2231; }

.proj-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.proj-info { flex: 1; min-width: 0; }
.proj-name { font-size: 12px; font-weight: 600; color: var(--c-text, #1e293b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.proj-addr { font-size: 10px; color: var(--c-text-soft, #94a3b8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.btn-remove-map {
    background: none; border: none; color: #cbd5e1; cursor: pointer;
    font-size: 11px; padding: 2px 4px; border-radius: 4px; opacity: 0;
    transition: color 0.15s, background 0.15s;
}
.proj-item:hover .btn-remove-map { opacity: 1; }
.btn-remove-map:hover { color: #ef4444; background: #fee2e2; }

/* Без координат */
.no-coords-section {
    border-top: 1px solid var(--c-border, #e2e8f0);
    padding: 8px 10px; overflow-y: auto; max-height: 40%;
}
.no-coords-title { font-size: 11px; font-weight: 700; color: var(--c-text-soft, #64748b); margin-bottom: 2px; }
.no-coords-hint  { font-size: 10px; color: var(--c-text-soft, #94a3b8); margin-bottom: 6px; }
.no-coords-item  { display: flex; align-items: center; gap: 6px; padding: 4px 0; border-bottom: 1px solid var(--c-border, #f1f5f9); }
.no-coords-item:last-child { border-bottom: none; }
.no-coords-name  { flex: 1; font-size: 11px; color: var(--c-text, #1e293b); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.btn-place {
    padding: 3px 8px; border: 1px solid #0ea5e9; border-radius: 6px;
    background: transparent; color: #0ea5e9; cursor: pointer;
    font-size: 11px; font-weight: 600; transition: all 0.15s; flex-shrink: 0;
}
.btn-place:hover       { background: #0ea5e9; color: white; }
.btn-place--active     { background: #ef4444; border-color: #ef4444; color: white; }
.btn-place:disabled    { opacity: 0.5; cursor: not-allowed; }

/* ══════════════════════════════════════════════════════════════════════════
   КАРТА
══════════════════════════════════════════════════════════════════════════ */
.map-container { flex: 1; position: relative; }
.leaflet-map   { width: 100%; height: 100%; }

/* ── Поиск на карте ─────────────────────────────────────────────────────── */
.map-search-box {
    position: absolute;
    top: 14px; left: 50%; transform: translateX(-50%);
    width: min(440px, calc(100% - 28px));
    z-index: 1000;
    filter: drop-shadow(0 4px 16px rgba(0,0,0,0.18));
}

.msb-input-row {
    display: flex; align-items: center; gap: 0;
    background: white;
    border-radius: 14px;
    border: 2px solid transparent;
    padding: 0 10px;
    transition: border-color 0.15s, box-shadow 0.15s;
    overflow: hidden;
}
.search-active .msb-input-row,
.msb-input-row:focus-within {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99,102,241,0.15);
    border-radius: 14px 14px 0 0;
}

html.dark .msb-input-row { background: #1e293b; }

.msb-icon  { font-size: 15px; flex-shrink: 0; margin-right: 6px; color: #94a3b8; }

.msb-input {
    flex: 1;
    border: none; outline: none;
    background: transparent;
    font-size: 14px;
    color: #1e293b;
    padding: 11px 0;
    font-family: inherit;
}
html.dark .msb-input { color: #e2e8f0; }
.msb-input::placeholder { color: #94a3b8; }

.msb-spinner {
    font-size: 16px; color: #94a3b8;
    animation: spin 0.8s linear infinite;
    flex-shrink: 0;
}

.msb-clear {
    background: none; border: none; cursor: pointer;
    color: #94a3b8; font-size: 14px; padding: 4px 4px;
    border-radius: 5px; flex-shrink: 0;
    transition: color 0.15s, background 0.15s;
}
.msb-clear:hover { color: #ef4444; background: #fee2e2; }

.msb-dropdown {
    list-style: none; margin: 0; padding: 4px;
    background: white;
    border: 2px solid #6366f1;
    border-top: none;
    border-radius: 0 0 14px 14px;
    max-height: 280px; overflow-y: auto;
}
html.dark .msb-dropdown { background: #1e293b; border-color: #6366f1; }

.msb-item {
    display: flex; align-items: center; gap: 10px;
    padding: 9px 10px; border-radius: 8px; cursor: pointer;
    transition: background 0.12s;
}
.msb-item:hover { background: #f1f5f9; }
html.dark .msb-item:hover { background: #0f2236; }

.msb-item-icon { font-size: 15px; flex-shrink: 0; }
.msb-item-body { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.msb-item-text {
    font-size: 13px; color: #1e293b; line-height: 1.35;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
html.dark .msb-item-text { color: #e2e8f0; }
.msb-item-coords { font-size: 11px; color: #94a3b8; font-family: monospace; }

.placement-banner {
    position: absolute; top: 12px; left: 50%; transform: translateX(-50%);
    background: #1e293b; color: white; padding: 10px 18px; border-radius: 14px;
    box-shadow: 0 6px 24px rgba(0,0,0,0.3); z-index: 1000;
    display: flex; align-items: center; gap: 10px; white-space: nowrap;
}
.placement-banner b { color: #38bdf8; }
.placement-banner button {
    padding: 5px 12px; border: 1px solid rgba(255,255,255,0.3); border-radius: 7px;
    background: rgba(255,255,255,0.1); color: white; cursor: pointer; font-size: 12px;
}
.placement-banner button:hover { background: rgba(255,255,255,0.2); }

.map-toast {
    position: absolute; bottom: 90px; left: 50%; transform: translateX(-50%);
    padding: 9px 18px; border-radius: 20px; font-size: 13px; font-weight: 600;
    z-index: 1000; white-space: nowrap; pointer-events: none;
    box-shadow: 0 4px 16px rgba(0,0,0,0.15);
}
.toast-ok  { background: #22c55e; color: white; }
.toast-err { background: #ef4444; color: white; }

.map-legend {
    position: absolute; bottom: 24px; left: 14px;
    background: var(--c-bg, white); border-radius: 10px; padding: 8px 12px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.1); z-index: 1000;
    display: flex; flex-direction: column; gap: 5px;
}
.legend-item { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--c-text, #1e293b); }
.legend-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

/* ══════════════════════════════════════════════════════════════════════════
   ПРАВАЯ ПАНЕЛЬ — ДЕТАЛИ
══════════════════════════════════════════════════════════════════════════ */
.detail-panel {
    width: 360px;
    flex-shrink: 0;
    background: var(--c-bg, white);
    border-left: 1px solid var(--c-border, #e2e8f0);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    z-index: 10;
    box-shadow: -4px 0 20px rgba(0,0,0,0.07);
}

/* Header */
.dp-header {
    padding: 16px 16px 10px;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    background: var(--c-bg, white);
}
.dp-title-row {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;
}
.dp-title  { font-size: 15px; font-weight: 700; color: var(--c-text, #1e293b); margin-bottom: 5px; line-height: 1.3; }
.dp-status {
    display: inline-block; padding: 2px 10px; border-radius: 20px;
    font-size: 11px; font-weight: 700; color: white;
}
.dp-close {
    background: none; border: none; font-size: 16px; cursor: pointer;
    color: var(--c-text-soft, #94a3b8); padding: 2px 4px; border-radius: 5px;
    flex-shrink: 0;
    transition: background 0.15s;
}
.dp-close:hover { background: var(--c-bg-secondary, #f1f5f9); }

/* Progress */
.dp-progress { padding: 10px 16px 0; }
.dp-progress-label { font-size: 11px; color: var(--c-text-soft, #64748b); margin-bottom: 5px; }
.dp-progress-bar   { height: 6px; background: var(--c-border, #e2e8f0); border-radius: 999px; overflow: hidden; }
.dp-progress-fill  { height: 100%; background: #22c55e; border-radius: 999px; transition: width 0.4s; }

/* Tabs */
.dp-tabs {
    display: flex; gap: 0;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    padding: 0 10px;
    overflow-x: auto;
}
.dp-tabs button {
    padding: 9px 10px;
    border: none; border-bottom: 2px solid transparent;
    background: transparent; cursor: pointer;
    font-size: 12px; font-weight: 500;
    color: var(--c-text-soft, #64748b);
    white-space: nowrap; transition: color 0.15s, border-color 0.15s;
    display: flex; align-items: center; gap: 4px;
}
.dp-tabs button.active { color: #0ea5e9; border-bottom-color: #0ea5e9; }
.dp-tabs button:hover  { color: var(--c-text, #1e293b); }

.tab-badge {
    background: #0ea5e9; color: white;
    border-radius: 20px; padding: 0 5px;
    font-size: 10px; font-weight: 700; line-height: 16px;
}

/* Body */
.dp-body {
    flex: 1; overflow-y: auto; padding: 12px 14px;
}

.dp-loading {
    display: flex; align-items: center; gap: 8px; justify-content: center;
    padding: 30px; color: var(--c-text-soft, #94a3b8); font-size: 13px;
}
.dp-spinner {
    font-size: 20px; animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.dp-empty {
    text-align: center; padding: 30px 14px;
    color: var(--c-text-soft, #94a3b8); font-size: 13px;
}

/* Info tab */
.dp-info { display: flex; flex-direction: column; gap: 0; }
.info-row {
    display: flex; align-items: flex-start; gap: 8px;
    padding: 7px 0; border-bottom: 1px solid var(--c-border, #f1f5f9);
}
.info-row:last-of-type { border-bottom: none; }
.info-label { font-size: 11px; color: var(--c-text-soft, #94a3b8); min-width: 120px; flex-shrink: 0; line-height: 1.5; }
.info-val   { font-size: 13px; color: var(--c-text, #1e293b); font-weight: 500; line-height: 1.5; }
.coords-val { font-family: monospace; font-size: 11px; }
.info-desc  { margin-top: 8px; font-size: 12px; color: var(--c-text-soft, #64748b); line-height: 1.5; background: var(--c-bg-secondary, #f8fafc); border-radius: 8px; padding: 8px 10px; }

.info-summary {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px;
}
.summary-chip {
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 10px; padding: 10px 6px;
    text-align: center; border: 1px solid var(--c-border, #e2e8f0);
}
.sc-num { display: block; font-size: 20px; font-weight: 800; color: var(--c-text, #1e293b); line-height: 1; }
.sc-lbl { display: block; font-size: 10px; color: var(--c-text-soft, #94a3b8); margin-top: 2px; }

.info-ks2-total {
    display: flex; justify-content: space-between; align-items: center;
    margin-top: 10px; padding: 10px 12px;
    background: #f0fdf4; border-radius: 10px;
    font-size: 12px; color: #166534;
}
.info-ks2-total b { font-size: 14px; }

/* ── Погода ── */
.weather-block { margin-top: 10px; }

.weather-loading {
    display: flex; align-items: center; gap: 7px;
    font-size: 12px; color: var(--c-text-soft, #94a3b8); padding: 4px 0;
}

.weather-card {
    background: linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%);
    border-radius: 12px; padding: 12px 14px; color: white;
}

.wc-main {
    display: flex; align-items: center; gap: 12px; margin-bottom: 10px;
}
.wc-icon  { font-size: 36px; line-height: 1; }
.wc-temp  { font-size: 26px; font-weight: 800; line-height: 1; }
.wc-label { font-size: 12px; opacity: 0.85; margin-top: 2px; }

.wc-chips {
    display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;
}
.wc-chip {
    display: flex; align-items: center; gap: 4px;
    background: rgba(255,255,255,0.2); border-radius: 20px;
    padding: 3px 9px; font-size: 11px;
}
.wcc-icon { font-size: 12px; }

.wc-source { font-size: 10px; opacity: 0.6; text-align: right; }

.weather-no-coords {
    font-size: 11px; color: var(--c-text-soft, #94a3b8);
    padding: 8px 10px;
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 8px; text-align: center;
}

/* Tasks tab */
.task-list { display: flex; flex-direction: column; gap: 6px; }
.task-item {
    display: flex; align-items: flex-start; gap: 9px;
    padding: 9px 10px; border-radius: 9px;
    background: var(--c-bg-secondary, #f8fafc);
    border: 1px solid var(--c-border, #e2e8f0);
}
.task-status-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; margin-top: 4px; }
.task-body  { flex: 1; min-width: 0; }
.task-title { font-size: 13px; font-weight: 600; color: var(--c-text, #1e293b); line-height: 1.35; }
.task-meta  { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; font-size: 11px; color: var(--c-text-soft, #94a3b8); }
.task-status-chip { font-weight: 600; }
.task-resp, .task-date { color: var(--c-text-soft, #94a3b8); }

/* Permits tab */
.permit-list { display: flex; flex-direction: column; gap: 8px; }
.permit-item {
    padding: 10px 12px; border-radius: 10px;
    border: 1px solid var(--c-border, #e2e8f0);
    background: var(--c-bg-secondary, #f8fafc);
}
.permit-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.permit-num    { font-size: 12px; font-weight: 700; color: var(--c-text, #1e293b); }
.permit-status {
    font-size: 10px; font-weight: 700; color: white;
    padding: 2px 7px; border-radius: 10px;
}
.permit-type { font-size: 11px; color: #0ea5e9; font-weight: 600; margin-bottom: 4px; }
.permit-desc { font-size: 12px; color: var(--c-text, #1e293b); line-height: 1.4; margin-bottom: 5px; }
.permit-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--c-text-soft, #94a3b8); }

/* KS-2 tab */
.ks2-total-row {
    font-size: 12px; color: var(--c-text-soft, #64748b);
    margin-bottom: 10px; padding: 8px 10px;
    background: #f0fdf4; border-radius: 8px;
}
.ks2-total-row b { color: #16a34a; font-size: 14px; }

.ks2-list { display: flex; flex-direction: column; gap: 7px; }
.ks2-item {
    padding: 10px 12px; border-radius: 10px;
    border: 1px solid var(--c-border, #e2e8f0);
    background: var(--c-bg-secondary, #f8fafc);
}
.ks2-num        { font-size: 12px; font-weight: 700; color: var(--c-text, #1e293b); margin-bottom: 4px; }
.ks2-meta       { display: flex; justify-content: space-between; font-size: 11px; color: var(--c-text-soft, #94a3b8); margin-bottom: 4px; }
.ks2-status     { font-weight: 600; }
.ks2-amount     { font-size: 14px; font-weight: 700; color: var(--c-text, #1e293b); }
.ks2-contractor { font-size: 11px; color: var(--c-text-soft, #94a3b8); margin-top: 3px; }

/* ── Transitions ─────────────────────────────────────────────────────────── */
.slide-right-enter-active { transition: transform 0.25s ease, opacity 0.25s ease; }
.slide-right-leave-active { transition: transform 0.2s ease, opacity 0.2s ease; }
.slide-right-enter-from, .slide-right-leave-to { transform: translateX(30px); opacity: 0; }

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from,  .fade-leave-to      { opacity: 0; }

/* ── Responsive ──────────────────────────────────────────────────────────── */
@media (max-width: 900px) {
    .detail-panel { position: absolute; right: 0; top: 0; bottom: 0; box-shadow: -4px 0 24px rgba(0,0,0,0.2); }
}
@media (max-width: 600px) {
    .map-sidebar { width: 100%; height: 200px; }
    .detail-panel { width: 100%; position: absolute; bottom: 0; right: 0; left: 0; height: 60%; border-left: none; border-top: 1px solid var(--c-border, #e2e8f0); }
}
</style>
