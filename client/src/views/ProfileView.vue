<script setup>
import { ref, computed, onMounted } from 'vue'

import { API_BASE } from '@/utils/config.js'

const user = ref(null)
const myTasks = ref([])
const loading = ref(true)
const toasts = ref([])

// Смена пароля
const showPasswordModal = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const passwordErrors = ref({})
const passwordLoading = ref(false)

function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id) }, 3000)
}

// --- Загрузка профиля ---
async function loadProfile() {
    try {
        const res = await fetch(`${API_BASE}/api/profile`, {
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error()
        const data = await res.json()
        user.value = data.user
    } catch {
        showToast('Не удалось загрузить профиль', 'error')
    }
}

// --- Загрузка моих задач ---
async function loadMyTasks() {
    try {
        const res = await fetch(`${API_BASE}/api/tasks`, {
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error()
        const all = await res.json()
        // Фильтруем задачи где ответственный совпадает с username
        myTasks.value = all.filter(t =>
            t.responsible?.toLowerCase() === user.value?.username?.toLowerCase()
        )
    } catch {
        showToast('Не удалось загрузить задачи', 'error')
    } finally {
        loading.value = false
    }
}

// --- Статистика ---
const stats = computed(() => {
    const total = myTasks.value.length
    const done = myTasks.value.filter(t => t.status === 'Выполнено').length
    const inProgress = myTasks.value.filter(t => t.status === 'В процессе').length
    const newTasks = myTasks.value.filter(t => t.status === 'Новая').length
    const overdue = myTasks.value.filter(t => {
        if (!t.deadline || t.status === 'Выполнено') return false
        return new Date(t.deadline) < new Date()
    }).length
    return { total, done, inProgress, newTasks, overdue }
})

// --- Смена пароля ---
function validatePassword() {
    const errors = {}
    if (!oldPassword.value) errors.old = 'Введите текущий пароль'
    if (!newPassword.value || newPassword.value.length < 6)
        errors.new = 'Минимум 6 символов'
    if (newPassword.value !== confirmPassword.value)
        errors.confirm = 'Пароли не совпадают'
    passwordErrors.value = errors
    return Object.keys(errors).length === 0
}

async function changePassword() {
    if (!validatePassword()) return
    passwordLoading.value = true
    try {
        const res = await fetch(`${API_BASE}/api/profile/password`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify({
                oldPassword: oldPassword.value,
                newPassword: newPassword.value
            })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Ошибка')
        showToast('Пароль успешно изменён')
        showPasswordModal.value = false
        oldPassword.value = ''
        newPassword.value = ''
        confirmPassword.value = ''
        passwordErrors.value = {}
    } catch (e) {
        showToast(e.message, 'error')
    } finally {
        passwordLoading.value = false
    }
}

// --- Роль ---
const ROLE_LABELS = {
    admin:    { label: 'Администратор', color: '#4f46e5', bg: '#ede9fe' },
    manager:  { label: 'Менеджер',      color: '#0369a1', bg: '#e0f2fe' },
    engineer: { label: 'Инженер',       color: '#16a34a', bg: '#dcfce7' },
}

function roleStyle(role) {
    const r = ROLE_LABELS[role] || { color: '#64748b', bg: '#f1f5f9' }
    return { color: r.color, background: r.bg }
}
function roleLabel(role) {
    return ROLE_LABELS[role]?.label || role
}

const PRIORITY_COLOR = { 'Высокий': '#ef4444', 'Средний': '#f59e0b', 'Низкий': '#22c55e' }

function isOverdue(task) {
    if (!task.deadline || task.status === 'Выполнено') return false
    return new Date(task.deadline) < new Date()
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

const STATUS_STYLE = {
    'Новая':       { bg: '#f1f5f9', color: '#64748b' },
    'В процессе':  { bg: '#fef9c3', color: '#ca8a04' },
    'Выполнено':   { bg: '#dcfce7', color: '#16a34a' },
}

onMounted(async () => {
    await loadProfile()
    if (user.value) await loadMyTasks()
    else loading.value = false
})
</script>

<template>
<div class="profile-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <h1 class="page-title">Личный кабинет</h1>

    <!-- Профиль -->
    <div class="profile-card" v-if="user">
        <div class="avatar-big">{{ user.username?.[0]?.toUpperCase() }}</div>
        <div class="profile-info">
            <h2>{{ user.username }}</h2>
            <span class="role-badge" :style="roleStyle(user.role)">
                {{ roleLabel(user.role) }}
            </span>
            <p class="profile-id">ID сотрудника: #{{ user.id }}</p>
        </div>
        <button class="change-pass-btn" @click="showPasswordModal = true">
            🔑 Сменить пароль
        </button>
    </div>

    <!-- Статистика -->
    <div class="stats-grid" v-if="!loading">
        <div class="stat-card">
            <div class="stat-icon" style="background:#ede9fe">📋</div>
            <div class="stat-val">{{ stats.total }}</div>
            <div class="stat-label">Всего задач</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background:#fef9c3">⚡</div>
            <div class="stat-val" style="color:#ca8a04">{{ stats.inProgress }}</div>
            <div class="stat-label">В процессе</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background:#dcfce7">✅</div>
            <div class="stat-val" style="color:#16a34a">{{ stats.done }}</div>
            <div class="stat-label">Выполнено</div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background:#fee2e2">⚠️</div>
            <div class="stat-val" style="color:#dc2626">{{ stats.overdue }}</div>
            <div class="stat-label">Просрочено</div>
        </div>
    </div>

    <!-- Мои задачи -->
    <div class="section">
        <h2 class="section-title">Мои задачи</h2>

        <div v-if="loading" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!myTasks.length" class="empty">
            <div class="empty-icon">📭</div>
            <p>Задач не назначено</p>
        </div>

        <div v-else class="tasks-list">
            <div
                v-for="task in myTasks"
                :key="task.id"
                class="task-row"
                :class="{ 'task-overdue': isOverdue(task) }"
            >
                <div
                    class="priority-dot"
                    :style="{ background: PRIORITY_COLOR[task.priority] || '#94a3b8' }"
                />
                <div class="task-info">
                    <div class="task-title">{{ task.title }}</div>
                    <div class="task-meta">
                        <span v-if="task.project_name">🏗️ {{ task.project_name }}</span>
                        <span v-if="task.deadline" :class="{ 'text-red': isOverdue(task) }">
                            📅 {{ formatDate(task.deadline) }}
                            <span v-if="isOverdue(task)">· Просрочено</span>
                        </span>
                    </div>
                </div>
                <span
                    class="status-badge"
                    :style="{ background: STATUS_STYLE[task.status]?.bg, color: STATUS_STYLE[task.status]?.color }"
                >
                    {{ task.status }}
                </span>
            </div>
        </div>
    </div>

    <!-- Модалка смены пароля -->
    <div v-if="showPasswordModal" class="modal" @click.self="showPasswordModal = false">
        <div class="modal-content">
            <h2>Смена пароля</h2>

            <div class="field">
                <input
                    v-model="oldPassword"
                    type="password"
                    placeholder="Текущий пароль"
                    :class="{ error: passwordErrors.old }"
                />
                <span v-if="passwordErrors.old" class="field-error">{{ passwordErrors.old }}</span>
            </div>
            <div class="field">
                <input
                    v-model="newPassword"
                    type="password"
                    placeholder="Новый пароль"
                    :class="{ error: passwordErrors.new }"
                />
                <span v-if="passwordErrors.new" class="field-error">{{ passwordErrors.new }}</span>
            </div>
            <div class="field">
                <input
                    v-model="confirmPassword"
                    type="password"
                    placeholder="Повторите новый пароль"
                    :class="{ error: passwordErrors.confirm }"
                />
                <span v-if="passwordErrors.confirm" class="field-error">{{ passwordErrors.confirm }}</span>
            </div>

            <div class="modal-actions">
                <button @click="changePassword" :disabled="passwordLoading">
                    {{ passwordLoading ? 'Сохранение...' : 'Сохранить' }}
                </button>
                <button class="cancel" @click="showPasswordModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>

.profile-page { padding: 40px; }

.page-title { margin: 0 0 30px; font-size: 32px; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 12px; color: white; font-size: 14px; animation: slide-in 0.3s ease; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }
@keyframes slide-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }

/* Profile card */
.profile-card {
    background: white;
    border-radius: 24px;
    padding: 32px;
    display: flex;
    align-items: center;
    gap: 24px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
    margin-bottom: 24px;
}

.avatar-big {
    width: 80px; height: 80px;
    border-radius: 50%;
    background: #4f46e5;
    color: white;
    font-size: 32px;
    font-weight: 700;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}

.profile-info { flex: 1; }
.profile-info h2 { margin: 0 0 8px; font-size: 24px; }
.profile-id { margin: 8px 0 0; font-size: 13px; color: #94a3b8; }

.role-badge {
    font-size: 13px; font-weight: 700;
    padding: 5px 14px; border-radius: 20px;
    display: inline-block;
}

.change-pass-btn {
    padding: 12px 20px;
    border: none; border-radius: 12px;
    background: #f1f5f9; color: #1e293b;
    cursor: pointer; font-size: 14px;
    transition: background 0.2s;
    white-space: nowrap;
}
.change-pass-btn:hover { background: #e2e8f0; }

/* Stats */
.stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin-bottom: 30px;
}

.stat-card {
    background: white;
    border-radius: 20px;
    padding: 24px;
    text-align: center;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
    display: flex; flex-direction: column; align-items: center; gap: 8px;
}

.stat-icon {
    width: 48px; height: 48px;
    border-radius: 14px;
    display: flex; align-items: center; justify-content: center;
    font-size: 22px;
}

.stat-val { font-size: 36px; font-weight: 800; color: #1e293b; line-height: 1; }
.stat-label { font-size: 13px; color: #94a3b8; }

/* Tasks section */
.section {
    background: white;
    border-radius: 24px;
    padding: 32px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
}

.section-title { margin: 0 0 20px; font-size: 20px; }

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 10px; }
.skeleton-row {
    height: 60px; border-radius: 12px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.empty { text-align: center; padding: 40px; color: #cbd5e1; }
.empty-icon { font-size: 48px; margin-bottom: 10px; }

/* Task rows */
.tasks-list { display: flex; flex-direction: column; gap: 10px; }

.task-row {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 18px;
    background: #f8fafc;
    border-radius: 14px;
    transition: background 0.15s;
}

.task-row:hover { background: #f1f5f9; }
.task-row.task-overdue { background: #fff5f5; }

.priority-dot {
    width: 10px; height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
}

.task-info { flex: 1; }
.task-title { font-size: 15px; font-weight: 500; color: #1e293b; margin-bottom: 4px; }
.task-meta { display: flex; gap: 14px; font-size: 12px; color: #94a3b8; }
.text-red { color: #ef4444; font-weight: 600; }

.status-badge {
    font-size: 12px; font-weight: 600;
    padding: 4px 12px; border-radius: 20px;
    white-space: nowrap;
}

/* Modal */
.modal {
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center;
    z-index: 999;
}

.modal-content {
    background: white;
    width: 440px;
    padding: 40px;
    border-radius: 24px;
    display: flex; flex-direction: column; gap: 16px;
}

.modal-content h2 { margin: 0; }

.field { display: flex; flex-direction: column; gap: 4px; }

input {
    padding: 13px; border-radius: 12px;
    border: 1px solid #cbd5e1; font-size: 14px;
}
input.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; padding-left: 4px; }

.modal-actions { display: flex; gap: 12px; margin-top: 4px; }

button {
    padding: 12px 20px; border: none;
    border-radius: 12px; background: #0ea5e9;
    color: white; cursor: pointer; font-size: 14px;
    transition: opacity 0.2s;
}
button:hover { opacity: 0.85; }
button:disabled { opacity: 0.5; cursor: not-allowed; }
.cancel { background: #64748b; }

</style>