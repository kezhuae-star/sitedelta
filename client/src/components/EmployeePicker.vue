<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
    modelValue: { type: String, default: '' },
    employees:  { type: Array, default: () => [] },
    placeholder:{ type: String, default: 'Введите ФИО или выберите из списка' },
    hasError:   { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'employee-added'])

const inputValue = ref(props.modelValue)
const isOpen     = ref(false)
const loading    = ref(false)
const root       = ref(null)

// Синхронизация при внешнем изменении
watch(() => props.modelValue, v => { inputValue.value = v })

// Отфильтрованный список
const filtered = computed(() => {
    const q = (inputValue.value || '').trim().toLowerCase()
    if (!q) return props.employees
    return props.employees.filter(e =>
        e.full_name.toLowerCase().includes(q)
    )
})

// Показывать ли кнопку "Добавить «...»"
const canAdd = computed(() => {
    const q = (inputValue.value || '').trim()
    if (!q) return false
    // Не показываем если уже точное совпадение
    return !props.employees.some(
        e => e.full_name.trim().toLowerCase() === q.toLowerCase()
    )
})

function onInput(e) {
    inputValue.value = e.target.value
    emit('update:modelValue', e.target.value)
    isOpen.value = true
}

function select(employee) {
    inputValue.value = employee.full_name
    emit('update:modelValue', employee.full_name)
    isOpen.value = false
}

async function addAndSelect() {
    const name = (inputValue.value || '').trim()
    if (!name) return

    loading.value = true
    try {
        const token = localStorage.getItem('token')
        const res = await fetch('/api/employees', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ full_name: name }),
        })
        const data = await res.json()
        if (data.id) {
            emit('employee-added', data)
            inputValue.value = data.full_name
            emit('update:modelValue', data.full_name)
        }
    } finally {
        loading.value = false
        isOpen.value = false
    }
}

// Закрываем при клике вне компонента
function onClickOutside(e) {
    if (root.value && !root.value.contains(e.target)) {
        isOpen.value = false
    }
}

onMounted(() => document.addEventListener('mousedown', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', onClickOutside))
</script>

<template>
<div class="ep-root" ref="root">
    <div class="ep-input-wrap" :class="{ 'ep-error': hasError }">
        <input
            class="ep-input"
            type="text"
            :value="inputValue"
            :placeholder="placeholder"
            @input="onInput"
            @focus="isOpen = true"
            autocomplete="off"
        />
        <button
            class="ep-arrow"
            tabindex="-1"
            @mousedown.prevent="isOpen = !isOpen"
            :title="isOpen ? 'Закрыть' : 'Открыть список'"
        >{{ isOpen ? '▲' : '▼' }}</button>
    </div>

    <Transition name="ep-drop">
        <div v-if="isOpen" class="ep-dropdown">

            <!-- Пустой список -->
            <div v-if="!filtered.length && !canAdd" class="ep-empty">
                Список пуст — напишите ФИО выше
            </div>

            <!-- Список сотрудников -->
            <div
                v-for="emp in filtered"
                :key="emp.id"
                class="ep-item"
                @mousedown.prevent="select(emp)"
            >
                <span class="ep-name">{{ emp.full_name }}</span>
                <span v-if="emp.position" class="ep-pos">{{ emp.position }}</span>
            </div>

            <!-- Добавить нового -->
            <div
                v-if="canAdd"
                class="ep-item ep-add"
                @mousedown.prevent="addAndSelect"
            >
                <span v-if="loading">⏳ Добавляем...</span>
                <span v-else>➕ Добавить <b>«{{ inputValue.trim() }}»</b></span>
            </div>
        </div>
    </Transition>
</div>
</template>

<style scoped>
.ep-root {
    position: relative;
    width: 100%;
}

.ep-input-wrap {
    display: flex;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    background: white;
    transition: border-color 0.15s;
}
.ep-input-wrap:focus-within { border-color: #1e5fa8; }
.ep-error { border-color: #ef4444 !important; }

.ep-input {
    flex: 1;
    padding: 11px 14px;
    border: none !important;
    outline: none;
    font-size: 14px;
    background: transparent;
    color: inherit;
    font-family: inherit;
    min-width: 0;
}

.ep-arrow {
    padding: 0 12px;
    border: none;
    background: transparent;
    color: #94a3b8;
    font-size: 11px;
    cursor: pointer;
    flex-shrink: 0;
}
.ep-arrow:hover { color: #475569; }

/* Выпадающий список */
.ep-dropdown {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.12);
    z-index: 500;
    max-height: 260px;
    overflow-y: auto;
    padding: 6px;
}

.ep-empty {
    padding: 14px;
    text-align: center;
    color: #94a3b8;
    font-size: 13px;
}

.ep-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.12s;
}
.ep-item:hover { background: #f1f5f9; }

.ep-name { font-size: 14px; color: #1e293b; font-weight: 500; }
.ep-pos  { font-size: 12px; color: #94a3b8; white-space: nowrap; }

.ep-add {
    border-top: 1px solid #f1f5f9;
    margin-top: 4px;
    color: #1e5fa8;
    font-size: 14px;
}
.ep-add:hover { background: #eff6ff; }

/* Анимация */
.ep-drop-enter-active,
.ep-drop-leave-active { transition: opacity 0.15s, transform 0.15s; }
.ep-drop-enter-from,
.ep-drop-leave-to   { opacity: 0; transform: translateY(-6px); }

/* Тёмная тема */
html.dark .ep-input-wrap { background: var(--c-input); border-color: var(--c-border); }
html.dark .ep-input      { color: var(--c-text); }
html.dark .ep-dropdown   { background: var(--c-card); border-color: var(--c-border); box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
html.dark .ep-item:hover { background: var(--c-hover); }
html.dark .ep-name       { color: var(--c-text); }
html.dark .ep-add        { border-color: var(--c-border); color: #60a5fa; }
html.dark .ep-add:hover  { background: var(--c-hover); }
html.dark .ep-empty      { color: var(--c-text-muted); }
</style>
