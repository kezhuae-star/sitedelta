<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from '@/composables/useTheme.js'

const props = defineProps({
    isOpen: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

const router = useRouter()

function getRole() {
    const token = localStorage.getItem('token')
    if (!token) return null
    try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        return payload.role
    } catch {
        return null
    }
}

const role      = computed(() => getRole())
const isManager = computed(() => ['admin', 'manager'].includes(role.value))
const isAdmin   = computed(() => role.value === 'admin')

const ROLE_LABELS = {
    admin:    'Администратор',
    manager:  'Менеджер',
    engineer: 'Инженер',
}

function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('role')
    router.push('/login')
    emit('close')
}

function close() { emit('close') }

const { isDark, toggle, fontSize, setFontSize } = useTheme()
</script>

<template>
<div class="sidebar" :class="{ open: isOpen }">

    <h2 class="logo">DELTA ERP</h2>

    <router-link to="/"            @click="close"><span class="nav-icon">📊</span> Dashboard</router-link>
    <router-link to="/projects"    @click="close"><span class="nav-icon">🏗️</span> Объекты</router-link>
    <router-link to="/tasks"       @click="close"><span class="nav-icon">📋</span> Задачи</router-link>
    <router-link to="/materials"   @click="close"><span class="nav-icon">📦</span> Материалы</router-link>
    <router-link to="/documents"   @click="close"><span class="nav-icon">📂</span> Документы</router-link>
    <router-link to="/logistics"   @click="close"><span class="nav-icon">🚛</span> Логистика</router-link>
    <router-link to="/construction"@click="close"><span class="nav-icon">🏗️</span> Стройдокументация</router-link>
    <router-link to="/employees"   @click="close"><span class="nav-icon">👥</span> Сотрудники</router-link>
    <router-link to="/acts"        @click="close"><span class="nav-icon">📋</span> КС-2 / КС-3</router-link>
    <router-link to="/map"         @click="close"><span class="nav-icon">🗺️</span> Карта объектов</router-link>

    <router-link v-if="isManager" to="/analytics" @click="close">
        <span class="nav-icon">⚡</span> Аналитика
    </router-link>

    <div class="divider" />

    <router-link to="/profile" @click="close">
        <span class="nav-icon">👤</span> Мой кабинет
    </router-link>

    <router-link v-if="isAdmin" to="/accounting" @click="close">
        <span class="nav-icon">💼</span> Бухгалтерия
    </router-link>

    <div class="role-chip">{{ ROLE_LABELS[role] || role }}</div>

    <button class="theme-toggle" @click="toggle">
        {{ isDark ? '☀️ Светлая тема' : '🌙 Тёмная тема' }}
    </button>

    <div class="font-size-row">
        <button
            class="font-btn"
            :class="{ active: fontSize === 'small' }"
            title="Мелкий шрифт"
            @click="setFontSize('small')"
        >A<span class="font-label">−</span></button>
        <button
            class="font-btn"
            :class="{ active: fontSize === 'normal' }"
            title="Обычный шрифт"
            @click="setFontSize('normal')"
        >A</button>
        <button
            class="font-btn font-btn--lg"
            :class="{ active: fontSize === 'large' }"
            title="Крупный шрифт"
            @click="setFontSize('large')"
        >A<span class="font-label">+</span></button>
    </div>

    <button class="logout" @click="logout">Выйти</button>

</div>
</template>

<style scoped>

.sidebar {
    width: 240px;
    min-height: 100vh;
    background: #0f172a;
    color: white;
    padding: 30px 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex-shrink: 0;
    transition: transform 0.3s ease;
}

.logo {
    margin-bottom: 32px;
    font-size: 24px;
    letter-spacing: 1px;
}

a {
    color: white;
    text-decoration: none;
    padding: 12px 14px;
    border-radius: 12px;
    transition: background 0.2s;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 15px;
}

a:hover { background: rgba(255,255,255,0.08); }
.router-link-active { background: #0ea5e9; }
.nav-icon { font-size: 17px; }

.divider {
    height: 1px;
    background: rgba(255,255,255,0.1);
    margin: 10px 0;
}

.role-chip {
    margin-top: 4px;
    padding: 6px 14px;
    background: rgba(255,255,255,0.07);
    border-radius: 20px;
    font-size: 12px;
    color: #94a3b8;
    text-align: center;
}

.theme-toggle {
    padding: 10px 14px;
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 12px;
    background: rgba(255,255,255,0.07);
    color: #94a3b8;
    cursor: pointer;
    font-size: 13px;
    text-align: left;
    transition: background 0.2s, color 0.2s;
}

.theme-toggle:hover {
    background: rgba(255,255,255,0.13);
    color: white;
}

/* ── Выбор размера шрифта ── */
.font-size-row {
    display: flex;
    gap: 6px;
    align-items: center;
}

.font-btn {
    flex: 1;
    padding: 7px 4px;
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 10px;
    background: rgba(255,255,255,0.07);
    color: #94a3b8;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    text-align: center;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
    line-height: 1;
}

.font-btn--lg {
    font-size: 16px;
}

.font-btn .font-label {
    font-size: 10px;
    vertical-align: super;
}

.font-btn:hover {
    background: rgba(255,255,255,0.13);
    color: white;
}

.font-btn.active {
    background: #0ea5e9;
    border-color: #0ea5e9;
    color: white;
}

.logout {
    margin-top: auto;
    padding: 13px;
    border: none;
    border-radius: 12px;
    background: #ef4444;
    color: white;
    cursor: pointer;
    font-size: 14px;
    transition: opacity 0.2s;
}

.logout:hover { opacity: 0.85; }

/* -------- Планшет -------- */
@media (max-width: 1024px) and (min-width: 768px) {
    .sidebar { width: 200px; padding: 24px 14px; }
    .logo { font-size: 20px; margin-bottom: 24px; }
    a { font-size: 14px; padding: 10px 12px; }
}

/* -------- Мобайл -------- */
@media (max-width: 767px) {
    .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        height: 100vh;
        z-index: 200;
        width: 260px;
        transform: translateX(-100%);
        box-shadow: none;
        overflow-y: auto;
    }

    .sidebar.open {
        transform: translateX(0);
        box-shadow: 4px 0 24px rgba(0, 0, 0, 0.4);
    }
}

</style>
