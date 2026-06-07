<script setup>
import { ref, onMounted } from 'vue'
import {
    Chart as ChartJS,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    CategoryScale,
    LinearScale,
    BarElement
} from 'chart.js'
import { Doughnut, Bar } from 'vue-chartjs'

ChartJS.register(
    Title,
    Tooltip,
    Legend,
    ArcElement,
    CategoryScale,
    LinearScale,
    BarElement
)

import { API_BASE } from '@/utils/config.js'

// --- State ---
const loading = ref(true)
const toasts = ref([])

const stats = ref({ projects: 0, tasks: 0, materials: 0, users: 0 })
const displayStats = ref({ projects: 0, tasks: 0, materials: 0, users: 0 })

const doughnutData = ref({
    labels: ['В работе', 'Новые', 'Завершены'],
    datasets: [{
        backgroundColor: ['#4f46e5', '#10b981', '#94a3b8'],
        data: [0, 0, 0]
    }]
})

const barData = ref({
    labels: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'],
    datasets: [
        {
            label: 'Объекты',
            backgroundColor: '#4f46e5',
            data: [0, 0, 0, 0, 0, 0]
        },
        {
            label: 'Задачи',
            backgroundColor: '#f59e0b',
            data: [0, 0, 0, 0, 0, 0]
        }
    ]
})

const barOptions = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 2,
    plugins: { legend: { position: 'top' } },
    scales: { y: { beginAtZero: true } }
}

const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 1.5,
    plugins: { legend: { position: 'bottom' } }
}

// --- Cards config ---
const CARDS = [
    { key: 'projects',  label: 'Объекты',      icon: '🏗️', accent: '#4f46e5', light: '#ede9fe' },
    { key: 'tasks',     label: 'Задачи',        icon: '📋', accent: '#f59e0b', light: '#fef3c7' },
    { key: 'materials', label: 'Материалы',     icon: '📦', accent: '#10b981', light: '#d1fae5' },
    { key: 'users',     label: 'Пользователи',  icon: '👥', accent: '#0ea5e9', light: '#e0f2fe' },
]

// --- Toast ---
function showToast(message, type = 'error') {
    const id = Date.now()
    toasts.value.push({ id, message, type })
    setTimeout(() => {
        toasts.value = toasts.value.filter(t => t.id !== id)
    }, 3000)
}

// --- Animate counters ---
function animateCounters(target) {
    const duration = 800
    const steps = 40
    const interval = duration / steps

    Object.keys(target).forEach(key => {
        const end = target[key]
        let current = 0
        const step = end / steps
        const timer = setInterval(() => {
            current += step
            if (current >= end) {
                displayStats.value[key] = end
                clearInterval(timer)
            } else {
                displayStats.value[key] = Math.floor(current)
            }
        }, interval)
    })
}

// --- Load ---
async function loadDashboard() {
    loading.value = true
    try {
        const token = localStorage.getItem('token')
        if (!token) {
            showToast('Токен не найден — войдите в систему')
            loading.value = false
            return
        }

        const res = await fetch(`${API_BASE}/api/dashboard`, {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        })

        if (res.status === 401) {
            showToast('Ошибка авторизации — войдите снова')
            loading.value = false
            return
        }

        if (!res.ok) throw new Error(`Ошибка сервера: ${res.status}`)

        const data = await res.json()

        stats.value = {
            projects:  data.projects  || 0,
            tasks:     data.tasks     || 0,
            materials: data.materials || 0,
            users:     data.users     || 0
        }

        // Донат — статусы проектов
        const ps = data.projectStats || []
        const getCount = (status) => {
            const found = ps.find(r => r.status === status)
            return found ? Number(found.count) : 0
        }
        doughnutData.value = {
            labels: ['В работе', 'Новые', 'Завершены'],
            datasets: [{
                backgroundColor: ['#4f46e5', '#10b981', '#94a3b8'],
                data: [
                    getCount('В работе'),
                    getCount('Новый'),
                    getCount('Завершён')
                ]
            }]
        }

        // Bar chart — используем данные по месяцам если есть, иначе заглушка
        if (data.monthly) {
            barData.value.datasets[0].data = data.monthly.projects || []
            barData.value.datasets[1].data = data.monthly.tasks || []
        } else {
            // Пример случайных данных для демонстрации
            barData.value = {
                labels: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн'],
                datasets: [
                    {
                        label: 'Объекты',
                        backgroundColor: '#4f46e5',
                        data: [2, 4, 3, 5, 4, data.projects || 6]
                    },
                    {
                        label: 'Задачи',
                        backgroundColor: '#f59e0b',
                        data: [5, 8, 6, 10, 9, data.tasks || 12]
                    }
                ]
            }
        }

        animateCounters(stats.value)

    } catch (err) {
        showToast(err.message || 'Не удалось загрузить данные')
    } finally {
        loading.value = false
    }
}

onMounted(loadDashboard)
</script>

<template>
<div class="dashboard">

    <!-- Toasts -->
    <div class="toasts">
        <div
            v-for="toast in toasts"
            :key="toast.id"
            class="toast"
            :class="toast.type"
        >
            {{ toast.message }}
        </div>
    </div>

    <!-- Шапка -->
    <div class="top-bar">
        <h1>Dashboard</h1>
        <button class="refresh-btn" @click="loadDashboard" :disabled="loading">
            <span :class="{ spinning: loading }">↻</span>
            Обновить
        </button>
    </div>

    <!-- Скелетон -->
    <div v-if="loading">
        <div class="cards">
            <div v-for="i in 4" :key="i" class="skeleton-card" />
        </div>
        <div class="charts-row">
            <div class="skeleton-chart" />
            <div class="skeleton-chart" />
        </div>
    </div>

    <!-- Контент -->
    <div v-else>

        <!-- Карточки -->
        <div class="cards">
            <div
                v-for="card in CARDS"
                :key="card.key"
                class="card"
            >
                <div class="card-top">
                    <span class="card-label">{{ card.label }}</span>
                    <div
                        class="card-icon"
                        :style="{ background: card.light, color: card.accent }"
                    >
                        {{ card.icon }}
                    </div>
                </div>
                <p
                    class="card-value"
                    :style="{ color: card.accent }"
                >
                    {{ displayStats[card.key] }}
                </p>
                <div
                    class="card-accent-line"
                    :style="{ background: card.accent }"
                />
            </div>
        </div>

        <!-- Графики -->
        <div class="charts-row">
            <div class="chart-card">
                <h2>Распределение</h2>
                <div class="chart-wrap">
                    <Doughnut :data="doughnutData" :options="doughnutOptions" />
                </div>
            </div>
            <div class="chart-card">
                <h2>Динамика по месяцам</h2>
                <div class="chart-wrap">
                    <Bar :data="barData" :options="barOptions" />
                </div>
            </div>
        </div>

    </div>

</div>
</template>

<style scoped>

.dashboard {
    width: 100%;
    padding: 40px;
}

/* --- Toasts --- */
.toasts {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 1000;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.toast {
    padding: 14px 20px;
    border-radius: 12px;
    color: white;
    font-size: 14px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.15);
    animation: slide-in 0.3s ease;
}

.toast.error   { background: #ef4444; }
.toast.success { background: #22c55e; }

@keyframes slide-in {
    from { opacity: 0; transform: translateX(40px); }
    to   { opacity: 1; transform: translateX(0); }
}

/* --- Top bar --- */
.top-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 30px;
}

.refresh-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border: none;
    border-radius: 12px;
    background: #0ea5e9;
    color: white;
    font-size: 15px;
    cursor: pointer;
    transition: opacity 0.2s;
}

.refresh-btn:hover    { opacity: 0.85; }
.refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.spinning {
    display: inline-block;
    font-size: 18px;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
}

/* --- Skeleton --- */
.skeleton-card {
    height: 130px;
    border-radius: 20px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}

.skeleton-chart {
    flex: 1;
    height: 320px;
    border-radius: 20px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}

@keyframes shimmer {
    from { background-position: 200% 0; }
    to   { background-position: -200% 0; }
}

/* --- Cards --- */
.cards {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 20px;
    margin-bottom: 30px;
}

.card {
    background: white;
    border-radius: 20px;
    padding: 25px 30px 0;
    box-shadow: 0 4px 20px rgba(0,0,0,0.08);
    overflow: hidden;
    position: relative;
}

.card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
}

.card-label {
    color: #94a3b8;
    font-size: 14px;
    font-weight: 500;
}

.card-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
}

.card-value {
    font-size: 44px;
    font-weight: bold;
    margin: 0 0 20px;
    line-height: 1;
}

.card-accent-line {
    height: 4px;
    border-radius: 0 0 4px 4px;
    margin: 0 -30px;
}

/* --- Charts --- */
.charts-row {
    display: flex;
    gap: 20px;
}

.chart-card {
    flex: 1;
    min-width: 0;
    background: white;
    border-radius: 20px;
    padding: 30px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.08);
}

.chart-card h2 {
    margin: 0 0 20px;
    font-size: 18px;
    color: #1e293b;
}

.chart-wrap {
    position: relative;
    width: 100%;
}

/* -------- Планшет -------- */
@media (max-width: 1023px) {
    .dashboard { padding: 28px; }
    .cards { grid-template-columns: repeat(2, 1fr); }
}

/* -------- Мобайл -------- */
@media (max-width: 767px) {
    .dashboard { padding: 16px; }

    .top-bar {
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 16px;
    }

    .top-bar h1 { font-size: 20px; }

    .refresh-btn { width: 100%; justify-content: center; }

    .cards {
        grid-template-columns: 1fr;
        gap: 12px;
        margin-bottom: 16px;
    }

    .card-value { font-size: 34px; }

    .charts-row { flex-direction: column; }

    .skeleton-chart { height: 200px; }
}

</style>