import { ref, onMounted, onUnmounted } from 'vue'
import { count } from '@/utils/offlineQueue.js'

/**
 * Реактивное состояние сети + счётчик ожидающих мутаций.
 *
 * isOnline   — true, если есть интернет
 * pendingCount — количество запросов в оффлайн-очереди
 */
export function useOnlineStatus() {
    const isOnline     = ref(navigator.onLine)
    const pendingCount = ref(0)

    async function refreshCount() {
        pendingCount.value = await count()
    }

    function onOnline()  { isOnline.value = true;  refreshCount() }
    function onOffline() { isOnline.value = false; refreshCount() }
    function onQueueChanged() { refreshCount() }

    onMounted(() => {
        refreshCount()
        window.addEventListener('online',              onOnline)
        window.addEventListener('offline',             onOffline)
        window.addEventListener('offlineQueueChanged', onQueueChanged)
        window.addEventListener('offlineSyncDone',     onQueueChanged)
    })

    onUnmounted(() => {
        window.removeEventListener('online',              onOnline)
        window.removeEventListener('offline',             onOffline)
        window.removeEventListener('offlineQueueChanged', onQueueChanged)
        window.removeEventListener('offlineSyncDone',     onQueueChanged)
    })

    return { isOnline, pendingCount }
}
