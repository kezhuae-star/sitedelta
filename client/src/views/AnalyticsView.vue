<script setup>
import { ref, onMounted } from 'vue'

import { API_BASE } from '@/utils/config.js'

const loading = ref({ workload: false, forecast: false, priority: false, benchmark: false })
const workload = ref([])
const forecast = ref([])
const priorityScores = ref([])
const benchmark = ref(null)
const toasts = ref([])

function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'error') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id) }, 3000)
}

async function fetchJSON(url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } })
    if (!res.ok) throw new Error(`Ошибка ${res.status}`)
    return res.json()
}

async function loadWorkload() {
    loading.value.workload = true
    try { workload.value = await fetchJSON(`${API_BASE}/api/analytics/workload`) }
    catch (e) { showToast('Загруженность: ' + e.message) }
    finally { loading.value.workload = false }
}

async function loadForecast() {
    loading.value.forecast = true
    try { forecast.value = await fetchJSON(`${API_BASE}/api/analytics/forecast`) }
    catch (e) { showToast('Прогноз: ' + e.message) }
    finally { loading.value.forecast = false }
}

async function loadPriority() {
    loading.value.priority = true
    try { priorityScores.value = await fetchJSON(`${API_BASE}/api/analytics/priority-score`) }
    catch (e) { showToast('Приоритеты: ' + e.message) }
    finally { loading.value.priority = false }
}

async function loadBenchmark() {
    loading.value.benchmark = true
    try { benchmark.value = await fetchJSON(`${API_BASE}/api/analytics/redis-benchmark`) }
    catch (e) { showToast('Бенчмарк: ' + e.message) }
    finally { loading.value.benchmark = false }
}

const LEVEL_STYLE = {
    'Перегружен':  { bg: '#fee2e2', color: '#dc2626' },
    'Нормальная':  { bg: '#dcfce7', color: '#16a34a' },
    'Низкая':      { bg: '#f1f5f9', color: '#64748b' },
}

const RISK_STYLE = {
    'Завершён':                        { bg: '#dcfce7', color: '#16a34a' },
    'Нормальный':                      { bg: '#e0f2fe', color: '#0369a1' },
    'Средний':                         { bg: '#fef9c3', color: '#ca8a04' },
    'Высокий — прогноз позже дедлайна':{ bg: '#fee2e2', color: '#dc2626' },
    'Не начат':                        { bg: '#f1f5f9', color: '#64748b' },
    'Нет задач':                       { bg: '#f1f5f9', color: '#94a3b8' },
}

const PRIORITY_COLOR = {
    'Высокий': '#ef4444',
    'Средний': '#f59e0b',
    'Низкий':  '#22c55e',
}

function badgeStyle(map, key) {
    const s = map[key] || { bg: '#f1f5f9', color: '#64748b' }
    return { background: s.bg, color: s.color }
}

function scoreBarWidth(score) {
    return Math.min(score, 100) + '%'
}

function scoreBarColor(score) {
    if (score >= 50) return '#ef4444'
    if (score >= 20) return '#f59e0b'
    return '#22c55e'
}

function workloadBarWidth(score, max) {
    return max > 0 ? Math.round((score / max) * 100) + '%' : '0%'
}

const maxWorkloadScore = () => Math.max(...workload.value.map(w => w.score), 1)

onMounted(() => {
    loadWorkload()
    loadForecast()
    loadPriority()
    loadBenchmark()
})
</script>

<template>
<div class="analytics-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <div class="page-header">
        <h1>Аналитика и расчёты</h1>
        <p class="subtitle">Алгоритмы автоматизации рабочего места</p>
    </div>

    <!-- ====================== ЗАГРУЖЕННОСТЬ ====================== -->
    <section class="section">
        <div class="section-header">
            <div>
                <h2>📊 Загруженность сотрудников</h2>
                <p class="section-desc">
                    Взвешенный score = Σ(количество задач × вес приоритета),
                    где Высокий=3, Средний=2, Низкий=1
                </p>
            </div>
            <button @click="loadWorkload" :disabled="loading.workload">
                {{ loading.workload ? 'Загрузка...' : '↻ Обновить' }}
            </button>
        </div>

        <div v-if="loading.workload" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!workload.length" class="empty">Нет активных задач с ответственными</div>

        <div v-else class="workload-list">
            <div v-for="w in workload" :key="w.responsible" class="workload-row">
                <div class="workload-name">
                    <span class="avatar">{{ w.responsible[0].toUpperCase() }}</span>
                    <div>
                        <div class="name-text">{{ w.responsible }}</div>
                        <div class="name-meta">{{ w.total }} задач · score {{ w.score }}</div>
                    </div>
                </div>

                <div class="workload-bar-wrap">
                    <div class="workload-bar">
                        <div
                            class="workload-bar-fill"
                            :style="{
                                width: workloadBarWidth(w.score, maxWorkloadScore()),
                                background: LEVEL_STYLE[w.level]?.color || '#64748b'
                            }"
                        />
                    </div>
                    <div class="priority-chips">
                        <span v-for="(cnt, pri) in w.byPriority" :key="pri" class="chip"
                            :style="{ background: PRIORITY_COLOR[pri] + '22', color: PRIORITY_COLOR[pri] }">
                            {{ pri }}: {{ cnt }}
                        </span>
                    </div>
                </div>

                <span class="level-badge" :style="badgeStyle(LEVEL_STYLE, w.level)">
                    {{ w.level }}
                </span>
            </div>
        </div>
    </section>

    <!-- ====================== ПРОГНОЗ ====================== -->
    <section class="section">
        <div class="section-header">
            <div>
                <h2>📅 Прогноз завершения проектов</h2>
                <p class="section-desc">
                    Скорость = выполненные задачи / 30 дней.
                    Прогноз = текущая дата + (оставшиеся / скорость)
                </p>
            </div>
            <button @click="loadForecast" :disabled="loading.forecast">
                {{ loading.forecast ? 'Загрузка...' : '↻ Обновить' }}
            </button>
        </div>

        <div v-if="loading.forecast" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!forecast.length" class="empty">Нет проектов</div>

        <div v-else class="forecast-grid">
            <div v-for="f in forecast" :key="f.project_id" class="forecast-card">
                <div class="forecast-top">
                    <h3>{{ f.project_name }}</h3>
                    <span class="risk-badge" :style="badgeStyle(RISK_STYLE, f.risk)">
                        {{ f.risk }}
                    </span>
                </div>

                <!-- Прогресс-бар -->
                <div class="progress-wrap">
                    <div class="progress-bar">
                        <div
                            class="progress-fill"
                            :style="{
                                width: f.progress_pct + '%',
                                background: f.progress_pct === 100 ? '#22c55e' : '#4f46e5'
                            }"
                        />
                    </div>
                    <span class="progress-label">{{ f.progress_pct }}%</span>
                </div>

                <div class="forecast-stats">
                    <div class="stat"><span class="stat-label">Всего задач</span><span class="stat-val">{{ f.total }}</span></div>
                    <div class="stat"><span class="stat-label">Выполнено</span><span class="stat-val done-val">{{ f.done }}</span></div>
                    <div class="stat"><span class="stat-label">Осталось</span><span class="stat-val">{{ f.remaining }}</span></div>
                </div>

                <div v-if="f.nearest_deadline" class="forecast-meta">
                    📅 Ближайший дедлайн: <b>{{ f.nearest_deadline }}</b>
                </div>
                <div v-if="f.forecast_date" class="forecast-meta">
                    🎯 Прогноз завершения: <b>{{ f.forecast_date }}</b>
                </div>
            </div>
        </div>
    </section>

    <!-- ====================== ПРИОРИТЕТЫ ====================== -->
    <section class="section">
        <div class="section-header">
            <div>
                <h2>⚡ Автоматическая расстановка приоритетов</h2>
                <p class="section-desc">
                    Scoring-алгоритм: просрочено +50, &lt;3 дней +30, &lt;7 дней +15,
                    Высокий +20, Средний +10, В процессе +5
                </p>
            </div>
            <button @click="loadPriority" :disabled="loading.priority">
                {{ loading.priority ? 'Загрузка...' : '↻ Обновить' }}
            </button>
        </div>

        <div v-if="loading.priority" class="skeleton-list">
            <div v-for="i in 4" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!priorityScores.length" class="empty">Нет активных задач</div>

        <div v-else>
            <!-- Только задачи требующие внимания -->
            <div class="attention-banner" v-if="priorityScores.filter(t => t.needs_attention).length">
                ⚠️ {{ priorityScores.filter(t => t.needs_attention).length }} задач требуют пересмотра приоритета
            </div>

            <div class="priority-table">
                <div class="pt-header">
                    <span>Задача</span>
                    <span>Текущий</span>
                    <span>Рекомендуется</span>
                    <span>Score</span>
                    <span>Причины</span>
                </div>
                <div
                    v-for="task in priorityScores"
                    :key="task.id"
                    class="pt-row"
                    :class="{ 'pt-row-attention': task.needs_attention }"
                >
                    <span class="pt-title">{{ task.title }}</span>

                    <span class="priority-pill"
                        :style="{ background: PRIORITY_COLOR[task.current_priority] + '22', color: PRIORITY_COLOR[task.current_priority] }">
                        {{ task.current_priority }}
                    </span>

                    <span class="priority-pill"
                        :class="{ 'pill-changed': task.needs_attention }"
                        :style="{ background: PRIORITY_COLOR[task.recommended_priority] + '22', color: PRIORITY_COLOR[task.recommended_priority] }">
                        {{ task.recommended_priority }}
                        <span v-if="task.needs_attention"> ⬆</span>
                    </span>

                    <div class="score-cell">
                        <div class="score-bar">
                            <div class="score-fill"
                                :style="{ width: scoreBarWidth(task.score), background: scoreBarColor(task.score) }" />
                        </div>
                        <span class="score-num">{{ task.score }}</span>
                    </div>

                    <span class="reasons">{{ task.reasons.join(', ') || '—' }}</span>
                </div>
            </div>
        </div>
    </section>

    <!-- ====================== REDIS BENCHMARK ====================== -->
    <section class="section">
        <div class="section-header">
            <div>
                <h2>🚀 Замеры производительности Redis</h2>
                <p class="section-desc">
                    Сравнение времени отклика: прямой запрос к PostgreSQL vs кеш Redis
                </p>
            </div>
            <button @click="loadBenchmark" :disabled="loading.benchmark">
                {{ loading.benchmark ? 'Замер...' : '▶ Запустить замер' }}
            </button>
        </div>

        <div v-if="loading.benchmark" class="benchmark-loading">
            ⏱ Выполняем замеры...
        </div>

        <div v-else-if="benchmark" class="benchmark-results">
            <div class="bench-cards">
                <div class="bench-card db-card">
                    <div class="bench-icon">🗄️</div>
                    <div class="bench-label">PostgreSQL (прямой запрос)</div>
                    <div class="bench-value">{{ benchmark.db_ms }} мс</div>
                </div>
                <div class="bench-card miss-card">
                    <div class="bench-icon">📭</div>
                    <div class="bench-label">Redis Cache MISS</div>
                    <div class="bench-value">{{ benchmark.cache_miss_ms }} мс</div>
                    <div class="bench-note">первое обращение</div>
                </div>
                <div class="bench-card hit-card">
                    <div class="bench-icon">⚡</div>
                    <div class="bench-label">Redis Cache HIT</div>
                    <div class="bench-value">{{ benchmark.cache_hit_ms }} мс</div>
                    <div class="bench-note">повторное обращение</div>
                </div>
                <div class="bench-card speedup-card">
                    <div class="bench-icon">📈</div>
                    <div class="bench-label">Ускорение</div>
                    <div class="bench-value speedup">{{ benchmark.speedup_x }}x</div>
                    <div class="bench-note">быстрее с кешем</div>
                </div>
            </div>

            <div class="bench-bar-section">
                <div class="bench-bar-row">
                    <span class="bench-bar-label">PostgreSQL</span>
                    <div class="bench-bar-track">
                        <div class="bench-bar-fill db-fill"
                            :style="{ width: Math.min(benchmark.db_ms / Math.max(benchmark.db_ms, 1) * 100, 100) + '%' }" />
                    </div>
                    <span class="bench-bar-ms">{{ benchmark.db_ms }} мс</span>
                </div>
                <div class="bench-bar-row">
                    <span class="bench-bar-label">Redis HIT</span>
                    <div class="bench-bar-track">
                        <div class="bench-bar-fill redis-fill"
                            :style="{ width: Math.min(benchmark.cache_hit_ms / Math.max(benchmark.db_ms, 1) * 100, 100) + '%' }" />
                    </div>
                    <span class="bench-bar-ms">{{ benchmark.cache_hit_ms }} мс</span>
                </div>
            </div>

            <div class="bench-conclusion">
                <b>Вывод:</b> Redis Cache HIT в <b>{{ benchmark.speedup_x }}x</b> раз быстрее прямого запроса к БД.
                Кеширование снижает нагрузку на PostgreSQL и уменьшает время отклика API.
            </div>
        </div>

        <div v-else class="empty">Нажмите «Запустить замер» для сравнения</div>
    </section>

</div>
</template>

<style scoped>

.analytics-page { padding: 40px; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 12px; color: white; font-size: 14px; animation: slide-in 0.3s ease; }
.toast.error { background: #ef4444; }
.toast.success { background: #22c55e; }
@keyframes slide-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }

/* Header */
.page-header { margin-bottom: 40px; }
.page-header h1 { margin: 0 0 6px; font-size: 32px; }
.subtitle { color: #94a3b8; margin: 0; }

/* Sections */
.section {
    background: white;
    border-radius: 24px;
    padding: 36px;
    margin-bottom: 30px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
}

.section-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 24px;
    gap: 20px;
}

.section-header h2 { margin: 0 0 6px; font-size: 20px; }
.section-desc { margin: 0; font-size: 13px; color: #94a3b8; max-width: 600px; }

button {
    padding: 10px 18px;
    border: none;
    border-radius: 12px;
    background: #0ea5e9;
    color: white;
    cursor: pointer;
    font-size: 14px;
    white-space: nowrap;
    transition: opacity 0.2s;
}
button:hover { opacity: 0.85; }
button:disabled { opacity: 0.5; cursor: not-allowed; }

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.skeleton-row {
    height: 56px;
    border-radius: 12px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.empty { text-align: center; padding: 40px; color: #cbd5e1; font-size: 15px; }

/* ---- WORKLOAD ---- */
.workload-list { display: flex; flex-direction: column; gap: 14px; }

.workload-row {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 16px 20px;
    background: #f8fafc;
    border-radius: 16px;
}

.workload-name { display: flex; align-items: center; gap: 12px; min-width: 200px; }

.avatar {
    width: 40px; height: 40px;
    border-radius: 50%;
    background: #4f46e5;
    color: white;
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 16px;
    flex-shrink: 0;
}

.name-text { font-weight: 600; font-size: 15px; }
.name-meta { font-size: 12px; color: #94a3b8; }

.workload-bar-wrap { flex: 1; display: flex; flex-direction: column; gap: 6px; }

.workload-bar {
    height: 10px;
    background: #e2e8f0;
    border-radius: 999px;
    overflow: hidden;
}

.workload-bar-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.6s ease;
}

.priority-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.chip { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 20px; }

.level-badge {
    font-size: 12px; font-weight: 600;
    padding: 5px 12px; border-radius: 20px;
    white-space: nowrap;
}

/* ---- FORECAST ---- */
.forecast-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 18px;
}

.forecast-card {
    background: #f8fafc;
    border-radius: 18px;
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.forecast-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.forecast-top h3 { margin: 0; font-size: 16px; }

.risk-badge { font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px; white-space: nowrap; }

.progress-wrap { display: flex; align-items: center; gap: 10px; }
.progress-bar { flex: 1; height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
.progress-fill { height: 100%; border-radius: 999px; transition: width 0.6s; }
.progress-label { font-size: 13px; font-weight: 700; color: #4f46e5; min-width: 36px; }

.forecast-stats { display: flex; gap: 12px; }
.stat { display: flex; flex-direction: column; align-items: center; flex: 1; background: white; border-radius: 10px; padding: 10px 6px; }
.stat-label { font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
.stat-val { font-size: 20px; font-weight: 700; color: #1e293b; }
.done-val { color: #22c55e; }

.forecast-meta { font-size: 13px; color: #64748b; }

/* ---- PRIORITY TABLE ---- */
.attention-banner {
    background: #fff7ed;
    color: #c2410c;
    padding: 12px 18px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 16px;
}

.priority-table { border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; }

.pt-header {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1.2fr 2fr;
    background: #f1f5f9;
    padding: 12px 18px;
    font-size: 12px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    gap: 12px;
}

.pt-row {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1.2fr 2fr;
    padding: 14px 18px;
    gap: 12px;
    align-items: center;
    border-top: 1px solid #f1f5f9;
    transition: background 0.15s;
}

.pt-row:hover { background: #fafafa; }
.pt-row-attention { background: #fffbeb; }

.pt-title { font-size: 14px; font-weight: 500; color: #1e293b; }

.priority-pill {
    font-size: 12px; font-weight: 600;
    padding: 4px 10px; border-radius: 20px;
    text-align: center;
}

.pill-changed { outline: 2px solid currentColor; }

.score-cell { display: flex; align-items: center; gap: 8px; }
.score-bar { flex: 1; height: 6px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
.score-fill { height: 100%; border-radius: 999px; transition: width 0.5s; }
.score-num { font-size: 13px; font-weight: 700; min-width: 24px; }

.reasons { font-size: 12px; color: #64748b; }

/* ---- BENCHMARK ---- */
.benchmark-loading {
    text-align: center; padding: 40px;
    font-size: 18px; color: #64748b;
    animation: pulse 1s infinite alternate;
}
@keyframes pulse { from { opacity: 0.5; } to { opacity: 1; } }

.bench-cards {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 28px;
}

.bench-card {
    border-radius: 18px;
    padding: 24px 20px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
}

.db-card    { background: #f1f5f9; }
.miss-card  { background: #fef9c3; }
.hit-card   { background: #dcfce7; }
.speedup-card { background: #ede9fe; }

.bench-icon { font-size: 28px; }
.bench-label { font-size: 12px; color: #64748b; font-weight: 600; }
.bench-value { font-size: 30px; font-weight: 800; color: #1e293b; }
.bench-value.speedup { color: #4f46e5; }
.bench-note { font-size: 11px; color: #94a3b8; }

.bench-bar-section { display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px; }

.bench-bar-row { display: flex; align-items: center; gap: 12px; }
.bench-bar-label { min-width: 100px; font-size: 13px; font-weight: 600; color: #64748b; }
.bench-bar-track { flex: 1; height: 14px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
.bench-bar-fill { height: 100%; border-radius: 999px; transition: width 0.8s ease; }
.db-fill    { background: #64748b; width: 100%; }
.redis-fill { background: #22c55e; }
.bench-bar-ms { min-width: 60px; font-size: 13px; font-weight: 700; }

.bench-conclusion {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    padding: 16px 20px;
    border-radius: 14px;
    font-size: 14px;
    color: #166534;
    line-height: 1.6;
}

</style>