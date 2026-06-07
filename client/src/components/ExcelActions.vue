<script setup>
/**
 * ExcelActions — кнопки «Экспорт Excel» и «Импорт Excel»
 *
 * Props:
 *   entity  — имя сущности: 'tasks' | 'projects' | 'materials' |
 *             'employees' | 'logistics' | 'transactions' | 'salaries'
 *   label   — название файла при скачивании (необязательно)
 *
 * Events:
 *   imported — после успешного импорта (родитель должен перезагрузить данные)
 */
import { ref } from 'vue'

const props = defineProps({
    entity: { type: String, required: true },
    label:  { type: String, default: '' },
})
const emit = defineEmits(['imported'])

const fileInput   = ref(null)
const exporting   = ref(false)
const importing   = ref(false)
const result      = ref(null)   // { imported, errors[] } | null

function getToken() { return localStorage.getItem('token') }

// ── Экспорт ────────────────────────────────────────────────────────────────
async function doExport() {
    exporting.value = true
    try {
        const res = await fetch(`/api/export/${props.entity}`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        })
        if (!res.ok) throw new Error(`Ошибка ${res.status}`)
        const blob = await res.blob()

        // Имя файла из заголовка или fallback
        const cd   = res.headers.get('Content-Disposition') || ''
        const match = cd.match(/filename\*=UTF-8''(.+)/)
        const name  = match
            ? decodeURIComponent(match[1])
            : `${props.label || props.entity}.xlsx`

        const url = URL.createObjectURL(blob)
        const a   = document.createElement('a')
        a.href = url; a.download = name; a.click()
        URL.revokeObjectURL(url)
    } catch (e) {
        result.value = { imported: 0, errors: [`Ошибка экспорта: ${e.message}`] }
    } finally {
        exporting.value = false
    }
}

// ── Импорт ────────────────────────────────────────────────────────────────
function triggerImport() {
    result.value = null
    fileInput.value?.click()
}

async function onFile(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = '' // сброс, чтобы можно было выбрать тот же файл снова

    importing.value = true
    result.value    = null
    try {
        const fd = new FormData()
        fd.append('file', file)
        const res  = await fetch(`/api/import/${props.entity}`, {
            method:  'POST',
            headers: { Authorization: `Bearer ${getToken()}` },
            body:    fd,
        })
        const data = await res.json()
        result.value = data
        if ((data.imported ?? 0) > 0) emit('imported')
    } catch (e) {
        result.value = { imported: 0, errors: [`Ошибка: ${e.message}`] }
    } finally {
        importing.value = false
    }
}
</script>

<template>
<div class="ea-wrap">

    <!-- Кнопка Экспорт -->
    <button
        class="ea-btn ea-export"
        :disabled="exporting"
        :title="`Скачать ${label || entity} в Excel`"
        @click="doExport"
    >
        <span class="ea-icon">{{ exporting ? '⏳' : '📥' }}</span>
        {{ exporting ? 'Скачивание...' : 'Экспорт' }}
    </button>

    <!-- Кнопка Импорт -->
    <button
        class="ea-btn ea-import"
        :disabled="importing"
        title="Загрузить данные из .xlsx"
        @click="triggerImport"
    >
        <span class="ea-icon">{{ importing ? '⏳' : '📤' }}</span>
        {{ importing ? 'Загрузка...' : 'Импорт' }}
    </button>

    <!-- Скрытый file-input -->
    <input
        ref="fileInput"
        type="file"
        accept=".xlsx,.xls"
        style="display:none"
        @change="onFile"
    />

    <!-- Результат импорта -->
    <Transition name="ea-slide">
        <div
            v-if="result"
            class="ea-result"
            :class="result.errors?.length ? 'ea-result--warn' : 'ea-result--ok'"
        >
            <button class="ea-close" @click="result = null">✕</button>

            <div class="ea-ok-line">
                ✅ Загружено записей: <b>{{ result.imported }}</b>
            </div>

            <div v-if="result.errors?.length" class="ea-errors">
                <div class="ea-err-title">⚠️ Ошибки ({{ result.errors.length }}):</div>
                <ul class="ea-err-list">
                    <li v-for="err in result.errors.slice(0, 7)" :key="err">{{ err }}</li>
                </ul>
                <div v-if="result.errors.length > 7" class="ea-err-more">
                    …ещё {{ result.errors.length - 7 }} ошибок
                </div>
            </div>
        </div>
    </Transition>
</div>
</template>

<style scoped>
.ea-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    position: relative;
}

/* ── Кнопки ── */
.ea-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 9px 16px;
    border: none;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: opacity 0.2s, background 0.2s;
}
.ea-btn:disabled { opacity: 0.6; cursor: default; }
.ea-btn:not(:disabled):hover { opacity: 0.85; }

.ea-export {
    background: #16a34a;
    color: white;
}
.ea-import {
    background: #0369a1;
    color: white;
}

.ea-icon { font-size: 15px; line-height: 1; }

/* ── Результат ── */
.ea-result {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 600;
    min-width: 280px;
    max-width: 420px;
    padding: 14px 16px;
    border-radius: 12px;
    border: 1px solid;
    box-shadow: 0 8px 32px rgba(0,0,0,0.15);
    background: white;
    font-size: 13px;
}

.ea-result--ok   { border-color: #86efac; background: #f0fdf4; color: #14532d; }
.ea-result--warn { border-color: #fde047; background: #fefce8; color: #713f12; }

html.dark .ea-result--ok   { background: #14532d; border-color: #22c55e; color: #bbf7d0; }
html.dark .ea-result--warn { background: #422006; border-color: #f59e0b; color: #fef9c3; }

.ea-close {
    float: right;
    background: none;
    border: none;
    font-size: 14px;
    cursor: pointer;
    opacity: 0.5;
    padding: 0;
    line-height: 1;
}
.ea-close:hover { opacity: 1; }

.ea-ok-line { font-weight: 600; margin-bottom: 6px; }

.ea-errors   { margin-top: 8px; }
.ea-err-title{ font-weight: 700; margin-bottom: 4px; }
.ea-err-list { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 2px; }
.ea-err-list li { word-break: break-all; }
.ea-err-more { margin-top: 4px; font-style: italic; opacity: 0.7; }

/* ── Анимация ── */
.ea-slide-enter-active,
.ea-slide-leave-active  { transition: opacity 0.2s, transform 0.2s; }
.ea-slide-enter-from,
.ea-slide-leave-to      { opacity: 0; transform: translateY(-6px); }
</style>
