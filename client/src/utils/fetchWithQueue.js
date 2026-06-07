/**
 * Перехватчик fetch для оффлайн-режима.
 *
 * Импортируется один раз в main.js. После этого работает прозрачно:
 * - GET/HEAD — обычный fetch (кэширует Service Worker).
 * - POST/PUT/PATCH/DELETE без интернета → запрос ставится в IndexedDB-очередь,
 *   возвращается фиктивный ответ { success: true, queued: true }.
 * - При восстановлении соединения очередь сбрасывается автоматически.
 *
 * Загрузка файлов (FormData) всегда требует сети — не перехватывается.
 */

import { enqueue, flush, count } from './offlineQueue.js'

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const _fetch = window.fetch.bind(window)

window.fetch = async function patchedFetch(input, init = {}) {
    const url    = typeof input === 'string' ? input : input.url
    const method = (init.method || 'GET').toUpperCase()

    // Не трогаем: не-API запросы, GET-запросы, загрузки файлов
    const isApi      = url.includes('/api/')
    const isMutation = MUTATION_METHODS.has(method)
    const isUpload   = init.body instanceof FormData

    if (!isApi || !isMutation || isUpload) {
        return _fetch(input, init)
    }

    // Есть сеть — обычный запрос
    if (navigator.onLine) {
        return _fetch(input, init)
    }

    // Нет сети — ставим в очередь
    const headers = { ...(init.headers || {}) }
    await enqueue({
        url,
        method,
        headers,
        body: typeof init.body === 'string' ? init.body : null,
    })

    // Уведомляем UI о появлении нового элемента в очереди
    window.dispatchEvent(new CustomEvent('offlineQueueChanged'))

    // Возвращаем «псевдо-успех», чтобы вьюхи не показывали ошибку
    return new Response(
        JSON.stringify({ success: true, queued: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
}

// При восстановлении соединения — сбрасываем очередь
window.addEventListener('online', async () => {
    const pending = await count()
    if (pending === 0) return

    const { synced, failed } = await flush()

    window.dispatchEvent(
        new CustomEvent('offlineSyncDone', { detail: { synced, failed } })
    )
    window.dispatchEvent(new CustomEvent('offlineQueueChanged'))
})
