<script setup>
/**
 * InnPicker — автодополнение компании по ИНН или названию через DaData ЕГРЮЛ.
 *
 * Props:
 *   modelValue  — строка (название компании в поле)
 *   placeholder — текст плейсхолдера
 *   hasError    — подсветить рамку ошибкой
 *
 * Emits:
 *   update:modelValue — при изменении текста
 *   company           — объект компании при выборе из дропдауна
 */
import { ref, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
    modelValue:  { type: String,  default: '' },
    placeholder: { type: String,  default: 'ИНН или название компании…' },
    hasError:    { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'company'])

const inputVal   = ref(props.modelValue)
const results    = ref([])
const isOpen     = ref(false)
const loading    = ref(false)
const noKey      = ref(false)
const selected   = ref(null)   // выбранная компания
let   debTimer   = null

watch(() => props.modelValue, v => {
    if (v !== inputVal.value) { inputVal.value = v; if (!v) selected.value = null }
})

function getToken() { return localStorage.getItem('token') }

async function search(q) {
    if (!q || q.length < 2) { results.value = []; isOpen.value = false; return }
    loading.value = true
    noKey.value   = false
    try {
        const res  = await fetch(`/api/suggest/party?q=${encodeURIComponent(q)}`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        })
        const data = await res.json()

        // Сервер вернул объект с полем error → ключ не задан
        if (data && !Array.isArray(data) && data.error) {
            noKey.value = true; results.value = []; isOpen.value = false; return
        }

        results.value = Array.isArray(data) ? data : []
        isOpen.value  = results.value.length > 0
    } catch {
        results.value = []
    } finally {
        loading.value = false
    }
}

function onInput(e) {
    const val = e.target.value
    inputVal.value = val
    selected.value = null
    emit('update:modelValue', val)
    clearTimeout(debTimer)
    debTimer = setTimeout(() => search(val), 350)
}

function pick(company) {
    inputVal.value = company.name
    selected.value = company
    emit('update:modelValue', company.name)
    emit('company', company)
    isOpen.value  = false
    results.value = []
}

function clearSelected() {
    selected.value = null
    inputVal.value = ''
    emit('update:modelValue', '')
    emit('company', null)
}

// Закрытие по клику вне компонента
function onDocClick(e) { if (!e.target.closest('.inn-wrap')) isOpen.value = false }
onMounted(()  => document.addEventListener('mousedown', onDocClick))
onUnmounted(() => document.removeEventListener('mousedown', onDocClick))

// Статус компании → читаемый текст
function statusLabel(s) {
    return { ACTIVE: '✅ Действующая', LIQUIDATING: '⚠️ Ликвидируется', LIQUIDATED: '❌ Ликвидирована' }[s] || s
}
function statusClass(s) {
    return { ACTIVE: 'sc--green', LIQUIDATING: 'sc--yellow', LIQUIDATED: 'sc--red' }[s] || ''
}
</script>

<template>
<div class="inn-wrap">

    <!-- Поле ввода -->
    <div class="inn-input-row">
        <input
            class="inn-input"
            :class="{ 'inn-error': hasError }"
            :value="inputVal"
            :placeholder="placeholder"
            autocomplete="off"
            @input="onInput"
            @focus="isOpen = results.length > 0"
        />
        <span v-if="loading" class="inn-spinner">⟳</span>
    </div>

    <!-- Ключ не задан -->
    <div v-if="noKey" class="inn-nokey">
        ⚠️ Для поиска по ЕГРЮЛ добавьте <code>DADATA_KEY</code> в <code>server/.env</code>
    </div>

    <!-- Дропдаун с результатами -->
    <ul v-if="isOpen && results.length" class="inn-dropdown">
        <li
            v-for="c in results"
            :key="c.inn || c.name"
            class="inn-item"
            @mousedown.prevent="pick(c)"
        >
            <div class="inn-item-top">
                <span class="inn-item-name">{{ c.name }}</span>
                <span class="inn-item-status" :class="statusClass(c.status)">
                    {{ statusLabel(c.status) }}
                </span>
            </div>
            <div class="inn-item-meta">
                <span v-if="c.inn"  class="inn-meta-chip">ИНН {{ c.inn }}</span>
                <span v-if="c.ogrn" class="inn-meta-chip">ОГРН {{ c.ogrn }}</span>
                <span v-if="c.address" class="inn-meta-addr">{{ c.address }}</span>
            </div>
        </li>
    </ul>

    <!-- Карточка выбранной компании -->
    <div v-if="selected" class="inn-card">
        <div class="inn-card-grid">
            <div v-if="selected.inn"  class="inn-card-field">
                <span class="ifc-label">ИНН</span>
                <span class="ifc-val mono">{{ selected.inn }}</span>
            </div>
            <div v-if="selected.kpp" class="inn-card-field">
                <span class="ifc-label">КПП</span>
                <span class="ifc-val mono">{{ selected.kpp }}</span>
            </div>
            <div v-if="selected.ogrn" class="inn-card-field">
                <span class="ifc-label">ОГРН</span>
                <span class="ifc-val mono">{{ selected.ogrn }}</span>
            </div>
            <div v-if="selected.address" class="inn-card-field inn-card-field--full">
                <span class="ifc-label">Адрес</span>
                <span class="ifc-val">{{ selected.address }}</span>
            </div>
            <div v-if="selected.director_name" class="inn-card-field inn-card-field--full">
                <span class="ifc-label">{{ selected.director_post || 'Руководитель' }}</span>
                <span class="ifc-val">{{ selected.director_name }}</span>
            </div>
        </div>
        <div class="inn-card-footer">
            <span class="inn-card-status" :class="statusClass(selected.status)">
                {{ statusLabel(selected.status) }}
            </span>
            <button class="inn-change-btn" @click="clearSelected">✏️ Изменить</button>
        </div>
    </div>

</div>
</template>

<style scoped>
.inn-wrap { position: relative; width: 100%; }

/* ── Input ── */
.inn-input-row { position: relative; }

.inn-input {
    width: 100%;
    padding: 10px 34px 10px 12px;
    border: 1px solid var(--c-border, #cbd5e1);
    border-radius: 10px;
    background: var(--c-bg, white);
    color: var(--c-text, #1e293b);
    font-size: var(--font-base, 15px);
    font-family: inherit;
    box-sizing: border-box;
    outline: none;
    transition: border-color 0.15s;
}
.inn-input:focus { border-color: #6366f1; }
.inn-error       { border-color: #ef4444 !important; }

.inn-spinner {
    position: absolute; right: 10px; top: 50%;
    transform: translateY(-50%);
    font-size: 16px; color: #94a3b8;
    animation: spin 0.8s linear infinite;
    pointer-events: none;
}
@keyframes spin { to { transform: translateY(-50%) rotate(360deg); } }

/* ── No-key notice ── */
.inn-nokey {
    margin-top: 4px;
    font-size: 11px; color: #b45309;
    background: #fef3c7;
    border: 1px solid #fcd34d;
    border-radius: 8px;
    padding: 6px 10px;
}
.inn-nokey code { font-family: monospace; background: #fde68a; border-radius: 3px; padding: 0 3px; }

/* ── Dropdown ── */
.inn-dropdown {
    position: absolute; top: calc(100% + 4px); left: 0; right: 0;
    background: var(--c-bg, white);
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 12px;
    box-shadow: 0 8px 28px rgba(0,0,0,0.14);
    list-style: none; margin: 0; padding: 4px;
    z-index: 600; max-height: 320px; overflow-y: auto;
}

.inn-item {
    padding: 10px 12px; border-radius: 8px; cursor: pointer;
    transition: background 0.12s;
}
.inn-item:hover { background: var(--c-bg-secondary, #f1f5f9); }

.inn-item-top {
    display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
    margin-bottom: 4px;
}
.inn-item-name {
    font-size: 13px; font-weight: 600; color: var(--c-text, #1e293b);
    line-height: 1.3;
}
.inn-item-status { font-size: 10px; white-space: nowrap; flex-shrink: 0; }

.inn-item-meta { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.inn-meta-chip {
    font-size: 10px; background: var(--c-bg-secondary, #f1f5f9);
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 6px; padding: 1px 6px;
    color: var(--c-text-soft, #64748b); font-family: monospace;
}
.inn-meta-addr {
    font-size: 10px; color: var(--c-text-soft, #94a3b8);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    max-width: 260px;
}

/* ── Company card ── */
.inn-card {
    margin-top: 6px;
    border: 1px solid #6366f1;
    border-radius: 10px;
    background: var(--c-bg, white);
    padding: 10px 12px;
    font-size: 12px;
}
.inn-card-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 12px;
    margin-bottom: 8px;
}
.inn-card-field { display: flex; flex-direction: column; gap: 1px; }
.inn-card-field--full { grid-column: 1 / -1; }

.ifc-label { font-size: 10px; color: var(--c-text-soft, #94a3b8); text-transform: uppercase; letter-spacing: 0.04em; }
.ifc-val   { font-size: 12px; color: var(--c-text, #1e293b); font-weight: 500; line-height: 1.4; }
.mono      { font-family: monospace; }

.inn-card-footer {
    display: flex; align-items: center; justify-content: space-between;
    border-top: 1px solid var(--c-border, #e2e8f0);
    padding-top: 7px; margin-top: 2px;
}
.inn-card-status { font-size: 11px; font-weight: 600; }
.inn-change-btn {
    background: none; border: 1px solid var(--c-border, #e2e8f0); border-radius: 7px;
    padding: 3px 9px; cursor: pointer; font-size: 11px; color: var(--c-text-soft, #64748b);
    transition: all 0.15s;
}
.inn-change-btn:hover { border-color: #6366f1; color: #6366f1; }

/* Status colors */
.sc--green  { color: #16a34a; }
.sc--yellow { color: #d97706; }
.sc--red    { color: #dc2626; }
</style>
