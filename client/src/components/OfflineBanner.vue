<script setup>
import { ref } from 'vue'
import { useOnlineStatus } from '@/composables/useOnlineStatus.js'
import { flush } from '@/utils/offlineQueue.js'

const { isOnline, pendingCount } = useOnlineStatus()

const syncing = ref(false)
const syncMsg = ref('')

// Показывать баннер: когда оффлайн ИЛИ когда есть ожидающие запросы
// syncMsg исчезает через 4 секунды

window.addEventListener('offlineSyncDone', (e) => {
    const { synced, failed } = e.detail
    syncMsg.value = failed === 0
        ? `✓ Синхронизировано ${synced} изменений`
        : `⚠ Синхронизировано ${synced}, не удалось ${failed}`
    setTimeout(() => { syncMsg.value = '' }, 4000)
})

async function manualSync() {
    syncing.value = true
    const { synced, failed } = await flush()
    syncing.value = false
    syncMsg.value = failed === 0
        ? `✓ Синхронизировано ${synced} изменений`
        : `⚠ Синхронизировано ${synced}, не удалось ${failed}`
    setTimeout(() => { syncMsg.value = '' }, 4000)
    window.dispatchEvent(new CustomEvent('offlineQueueChanged'))
}
</script>

<template>
<!-- Оффлайн-баннер -->
<Transition name="banner">
<div
    v-if="!isOnline || pendingCount > 0 || syncMsg"
    class="offline-banner"
    :class="{
        'banner--offline': !isOnline,
        'banner--pending': isOnline && pendingCount > 0,
        'banner--synced':  isOnline && pendingCount === 0 && syncMsg,
    }"
>
    <span class="banner-icon">
        {{ !isOnline ? '📵' : pendingCount > 0 ? '🔄' : '✅' }}
    </span>

    <span class="banner-text">
        <template v-if="!isOnline">
            Нет подключения — данные из кэша
            <span v-if="pendingCount > 0">
                · {{ pendingCount }} {{ pendingCount === 1 ? 'изменение' : 'изменений' }} в очереди
            </span>
        </template>
        <template v-else-if="pendingCount > 0">
            Подключение восстановлено · синхронизация {{ pendingCount }} {{ pendingCount === 1 ? 'изменения' : 'изменений' }}…
        </template>
        <template v-else>
            {{ syncMsg }}
        </template>
    </span>

    <!-- Кнопка ручной синхронизации (если онлайн и есть ожидающие) -->
    <button
        v-if="isOnline && pendingCount > 0 && !syncing"
        class="sync-btn"
        @click="manualSync"
    >
        Синхронизировать
    </button>

    <span v-if="syncing" class="syncing-spinner">⏳</span>
</div>
</Transition>
</template>

<style scoped>
.offline-banner {
    position: fixed;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 500;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 20px;
    border-radius: 14px;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    max-width: calc(100vw - 32px);
    white-space: nowrap;
    overflow: hidden;
}

.banner--offline  { background: #1e293b; color: #f1f5f9; }
.banner--pending  { background: #1d4ed8; color: #ffffff; }
.banner--synced   { background: #15803d; color: #ffffff; }

.banner-icon { font-size: 18px; flex-shrink: 0; }

.banner-text {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
}

.sync-btn {
    flex-shrink: 0;
    padding: 6px 14px;
    border: 2px solid rgba(255, 255, 255, 0.5);
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s;
    min-height: unset;
}
.sync-btn:hover { background: rgba(255, 255, 255, 0.15); }

/* Анимация появления/исчезновения */
.banner-enter-active,
.banner-leave-active {
    transition: opacity 0.3s ease, transform 0.3s ease;
}
.banner-enter-from {
    opacity: 0;
    transform: translateX(-50%) translateY(20px);
}
.banner-leave-to {
    opacity: 0;
    transform: translateX(-50%) translateY(20px);
}

@media (max-width: 767px) {
    .offline-banner {
        bottom: 12px;
        font-size: 13px;
        padding: 10px 14px;
        gap: 8px;
    }
}
</style>
