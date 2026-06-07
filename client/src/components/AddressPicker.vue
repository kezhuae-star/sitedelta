<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
    modelValue: { type: String, default: '' },
    placeholder: { type: String, default: 'Начните вводить адрес…' },
    hasError:   { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'coords'])

const inputVal    = ref(props.modelValue)
const suggestions = ref([])
const isOpen      = ref(false)
const loading     = ref(false)
let debounceTimer = null

// Sync prop → local
watch(() => props.modelValue, v => { if (v !== inputVal.value) inputVal.value = v })

function getToken() { return localStorage.getItem('token') }

async function fetchSuggestions(q) {
    if (!q || q.length < 2) { suggestions.value = []; isOpen.value = false; return }
    loading.value = true
    try {
        const res  = await fetch(`/api/suggest/address?q=${encodeURIComponent(q)}`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        })
        const data = await res.json()
        suggestions.value = data
        isOpen.value = data.length > 0
    } catch {
        suggestions.value = []
    } finally {
        loading.value = false
    }
}

function onInput(e) {
    const val = e.target.value
    inputVal.value = val
    emit('update:modelValue', val)
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => fetchSuggestions(val), 300)
}

function select(s) {
    inputVal.value = s.value
    emit('update:modelValue', s.value)
    if (s.lat && s.lng) emit('coords', { lat: s.lat, lng: s.lng })
    isOpen.value = false
    suggestions.value = []
}

function closeDropdown() {
    isOpen.value = false
}

// Закрываем при клике снаружи
function onDocMousedown(e) {
    if (!e.target.closest('.ap-wrap')) closeDropdown()
}
import { onMounted, onUnmounted } from 'vue'
onMounted(()  => document.addEventListener('mousedown', onDocMousedown))
onUnmounted(() => document.removeEventListener('mousedown', onDocMousedown))
</script>

<template>
<div class="ap-wrap">
    <div class="ap-input-row">
        <input
            class="ap-input"
            :class="{ 'ap-error': hasError }"
            :value="inputVal"
            :placeholder="placeholder"
            autocomplete="off"
            @input="onInput"
            @focus="isOpen = suggestions.length > 0"
        />
        <span v-if="loading" class="ap-spinner">⟳</span>
    </div>

    <ul v-if="isOpen && suggestions.length" class="ap-dropdown">
        <li
            v-for="s in suggestions"
            :key="s.value"
            class="ap-item"
            @mousedown.prevent="select(s)"
        >
            <span class="ap-icon">📍</span>
            <span class="ap-text">{{ s.value }}</span>
            <span v-if="s.lat" class="ap-coords">{{ Number(s.lat).toFixed(4) }}, {{ Number(s.lng).toFixed(4) }}</span>
        </li>
    </ul>
</div>
</template>

<style scoped>
.ap-wrap {
    position: relative;
    width: 100%;
}

.ap-input-row {
    position: relative;
}

.ap-input {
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

.ap-input:focus { border-color: #0ea5e9; }
.ap-error       { border-color: #ef4444 !important; }

.ap-spinner {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 16px;
    color: #94a3b8;
    animation: spin 0.8s linear infinite;
    pointer-events: none;
}

@keyframes spin { from { transform: translateY(-50%) rotate(0deg); } to { transform: translateY(-50%) rotate(360deg); } }

.ap-dropdown {
    position: absolute;
    top: calc(100% + 4px);
    left: 0; right: 0;
    background: var(--c-bg, white);
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.13);
    list-style: none;
    margin: 0;
    padding: 4px;
    z-index: 500;
    max-height: 260px;
    overflow-y: auto;
}

.ap-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 12px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s;
}

.ap-item:hover { background: var(--c-bg-secondary, #f1f5f9); }

.ap-icon  { font-size: 14px; flex-shrink: 0; }
.ap-text  { flex: 1; font-size: var(--font-sm, 13px); color: var(--c-text, #1e293b); line-height: 1.35; }
.ap-coords {
    font-size: 11px;
    color: var(--c-text-soft, #94a3b8);
    white-space: nowrap;
    flex-shrink: 0;
}

/* Dark theme */
html.dark .ap-dropdown { box-shadow: 0 8px 24px rgba(0,0,0,0.4); }
</style>
