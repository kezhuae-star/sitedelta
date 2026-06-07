/**
 * Очередь оффлайн-мутаций на основе IndexedDB.
 *
 * Когда устройство не в сети, POST/PUT/DELETE сохраняются здесь.
 * При восстановлении соединения flush() воспроизводит их по порядку.
 */

const DB_NAME    = 'delta-erp-offline'
const STORE_NAME = 'queue'
const DB_VERSION = 1

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION)

        req.onupgradeneeded = (e) => {
            const db    = e.target.result
            const store = db.createObjectStore(STORE_NAME, {
                keyPath:       'id',
                autoIncrement: true,
            })
            store.createIndex('timestamp', 'timestamp', { unique: false })
        }

        req.onsuccess = () => resolve(req.result)
        req.onerror   = () => reject(req.error)
    })
}

/** Добавить запрос в очередь. */
export async function enqueue(entry) {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx    = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req   = store.add({ ...entry, timestamp: Date.now() })
        req.onsuccess = () => resolve(req.result)
        req.onerror   = () => reject(req.error)
    })
}

/** Получить все записи очереди по порядку. */
export async function getAll() {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx    = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req   = store.getAll()
        req.onsuccess = () => resolve(req.result)
        req.onerror   = () => reject(req.error)
    })
}

/** Удалить запись по id. */
export async function remove(id) {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx    = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const req   = store.delete(id)
        req.onsuccess = () => resolve()
        req.onerror   = () => reject(req.error)
    })
}

/** Количество записей в очереди. */
export async function count() {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx    = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req   = store.count()
        req.onsuccess = () => resolve(req.result)
        req.onerror   = () => reject(req.error)
    })
}

/**
 * Воспроизвести все накопленные запросы.
 * Возвращает { synced, failed }.
 */
export async function flush() {
    const items = await getAll()
    let synced = 0
    let failed = 0

    for (const item of items) {
        try {
            const res = await fetch(item.url, {
                method:  item.method,
                headers: item.headers,
                body:    item.body,
            })
            if (res.ok || res.status < 500) {
                await remove(item.id)
                synced++
            } else {
                failed++
            }
        } catch {
            // Всё ещё нет сети — прекращаем попытки
            failed++
            break
        }
    }

    return { synced, failed }
}
