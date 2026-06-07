// Перехватчик fetch подключается первым — до любых запросов
import './utils/fetchWithQueue.js'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import './assets/responsive.css'
import './assets/themes.css'

createApp(App).use(router).mount('#app')

// ── Регистрация Service Worker ─────────────────────────────────────────────
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const reg = await navigator.serviceWorker.register('/sw.js', {
                scope: '/',
            })
            console.log('[SW] Зарегистрирован:', reg.scope)

            // Слушаем сообщение от SW о необходимости синхронизации
            navigator.serviceWorker.addEventListener('message', (event) => {
                if (event.data?.type === 'SYNC_REQUESTED') {
                    window.dispatchEvent(new Event('online'))
                }
            })

            // Регистрируем Background Sync, если поддерживается браузером
            if ('SyncManager' in window) {
                window.addEventListener('online', async () => {
                    try {
                        await reg.sync.register('delta-sync')
                    } catch {
                        // Браузер не поддерживает — fetchWithQueue сам сбросит очередь
                    }
                })
            }
        } catch (err) {
            console.warn('[SW] Ошибка регистрации:', err)
        }
    })
}
