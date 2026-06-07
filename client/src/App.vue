<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from './components/Sidebar.vue'
import OfflineBanner from './components/OfflineBanner.vue'

const route       = useRoute()
const sidebarOpen = ref(false)
</script>

<template>
<div class="layout">

    <template v-if="route.path !== '/login'">
        <button
            class="hamburger"
            :class="{ 'hamburger--open': sidebarOpen }"
            @click="sidebarOpen = !sidebarOpen"
            aria-label="Меню"
        >
            <span /><span /><span />
        </button>

        <div
            v-if="sidebarOpen"
            class="sidebar-backdrop"
            @click="sidebarOpen = false"
        />

        <Sidebar :is-open="sidebarOpen" @close="sidebarOpen = false" />
    </template>

    <div class="content">
        <router-view />
    </div>

    <!-- Баннер оффлайн-режима (глобальный, всегда поверх контента) -->
    <OfflineBanner />

</div>
</template>

<style>
*, *::before, *::after { box-sizing: border-box; }

body {
    margin: 0;
    font-family: Arial, sans-serif;
    background: #f1f5f9;
}

#app { height: 100%; }

.layout {
    display: flex;
    min-height: 100vh;
}

.content {
    flex: 1;
    min-width: 0;
    overflow-x: hidden;
}

/* ---------- Кнопка-гамбургер ---------- */
.hamburger {
    display: none;
    position: fixed;
    top: 14px;
    left: 14px;
    z-index: 300;
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 10px;
    background: #0f172a;
    cursor: pointer;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 5px;
    padding: 0;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}

.hamburger span {
    display: block;
    width: 20px;
    height: 2px;
    background: white;
    border-radius: 2px;
    transition: transform 0.3s ease, opacity 0.3s ease;
}

.hamburger--open span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
.hamburger--open span:nth-child(2) { opacity: 0; transform: scaleX(0); }
.hamburger--open span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

/* ---------- Затемнение фона ---------- */
.sidebar-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 150;
    animation: backdrop-in 0.2s ease;
}

@keyframes backdrop-in {
    from { opacity: 0; }
    to   { opacity: 1; }
}

/* ---------- Мобайл ---------- */
@media (max-width: 767px) {
    .hamburger { display: flex; }
    .content   { padding-top: 64px; }
}
</style>
