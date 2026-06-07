<script setup>
import { ref, computed, onMounted } from 'vue'
import ExcelActions from '@/components/ExcelActions.vue'

const employees  = ref([])
const loading    = ref(true)
const toasts     = ref([])
const searchQ    = ref('')

const showModal  = ref(false)
const isEditing  = ref(false)
const editTarget = ref(null)

const form = ref({ full_name: '', position: '', phone: '' })
const formErrors = ref({})

function token() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

async function load() {
    loading.value = true
    try {
        const res = await fetch('/api/employees', {
            headers: { Authorization: `Bearer ${token()}` }
        })
        employees.value = await res.json()
    } catch { showToast('Ошибка загрузки', 'error') }
    finally { loading.value = false }
}

const filtered = computed(() => {
    const q = searchQ.value.trim().toLowerCase()
    if (!q) return employees.value
    return employees.value.filter(e =>
        e.full_name.toLowerCase().includes(q) ||
        (e.position || '').toLowerCase().includes(q) ||
        (e.phone || '').includes(q)
    )
})

function openAdd() {
    isEditing.value = false
    editTarget.value = null
    form.value = { full_name: '', position: '', phone: '' }
    formErrors.value = {}
    showModal.value = true
}

function openEdit(emp) {
    isEditing.value = true
    editTarget.value = emp
    form.value = { full_name: emp.full_name, position: emp.position || '', phone: emp.phone || '' }
    formErrors.value = {}
    showModal.value = true
}

function validate() {
    const e = {}
    if (!form.value.full_name.trim()) e.full_name = 'Введите ФИО'
    formErrors.value = e
    return !Object.keys(e).length
}

async function save() {
    if (!validate()) return
    try {
        const url    = isEditing.value ? `/api/employees/${editTarget.value.id}` : '/api/employees'
        const method = isEditing.value ? 'PUT' : 'POST'
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
            body: JSON.stringify({
                full_name: form.value.full_name.trim(),
                position:  form.value.position.trim() || null,
                phone:     form.value.phone.trim() || null,
            })
        })
        if (!res.ok) {
            const data = await res.json()
            showToast(data.error || 'Ошибка', 'error')
            return
        }
        const data = await res.json()
        if (data.already_exists) {
            showToast('Сотрудник с таким ФИО уже существует', 'error')
            return
        }
        showToast(isEditing.value ? 'Данные обновлены' : 'Сотрудник добавлен')
        showModal.value = false
        load()
    } catch { showToast('Ошибка сохранения', 'error') }
}

async function remove(emp) {
    if (!confirm(`Удалить «${emp.full_name}»?`)) return
    try {
        await fetch(`/api/employees/${emp.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token()}` }
        })
        employees.value = employees.value.filter(e => e.id !== emp.id)
        showToast('Сотрудник удалён')
    } catch { showToast('Ошибка удаления', 'error') }
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

onMounted(load)
</script>

<template>
<div class="emp-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <!-- Шапка -->
    <div class="top-bar">
        <div>
            <h1>Сотрудники</h1>
            <p class="subtitle">Список мастеров, прорабов и инженеров для назначения на задачи</p>
        </div>
        <div class="top-right">
            <ExcelActions entity="employees" label="Сотрудники" @imported="load" />
            <button class="btn-add" @click="openAdd">+ Добавить сотрудника</button>
        </div>
    </div>

    <!-- Поиск -->
    <div class="search-row">
        <input
            v-model="searchQ"
            class="search-input"
            placeholder="Поиск по ФИО, должности, телефону..."
        />
        <div class="count-badge">{{ filtered.length }} чел.</div>
    </div>

    <!-- Скелетон -->
    <div v-if="loading" class="skel-list">
        <div v-for="i in 5" :key="i" class="skel-row" />
    </div>

    <!-- Пустое -->
    <div v-else-if="!filtered.length" class="empty">
        <div class="empty-icon">👥</div>
        <p v-if="searchQ">Ничего не найдено по запросу «{{ searchQ }}»</p>
        <p v-else>Список пуст — добавьте первого сотрудника</p>
    </div>

    <!-- Таблица -->
    <div v-else class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>#</th>
                    <th>ФИО</th>
                    <th>Должность</th>
                    <th>Телефон</th>
                    <th>Добавлен</th>
                    <th></th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(emp, idx) in filtered" :key="emp.id">
                    <td class="td-num">{{ idx + 1 }}</td>
                    <td class="td-name">
                        <span class="avatar">{{ emp.full_name.charAt(0).toUpperCase() }}</span>
                        {{ emp.full_name }}
                    </td>
                    <td class="td-pos">{{ emp.position || '—' }}</td>
                    <td class="td-phone">
                        <a v-if="emp.phone" :href="`tel:${emp.phone}`">{{ emp.phone }}</a>
                        <span v-else>—</span>
                    </td>
                    <td class="td-date">{{ formatDate(emp.created_at) }}</td>
                    <td class="td-actions">
                        <button class="btn-edit" @click="openEdit(emp)" title="Редактировать">✏️</button>
                        <button class="btn-del"  @click="remove(emp)"   title="Удалить">🗑️</button>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- Модалка -->
    <div v-if="showModal" class="modal" @click.self="showModal = false">
        <div class="modal-content">
            <button class="close-x" @click="showModal = false">✕</button>
            <h2>{{ isEditing ? 'Редактировать сотрудника' : 'Новый сотрудник' }}</h2>

            <div class="field">
                <label>ФИО *</label>
                <input
                    v-model="form.full_name"
                    placeholder="Иванов Иван Иванович"
                    :class="{ error: formErrors.full_name }"
                    autofocus
                />
                <span v-if="formErrors.full_name" class="field-error">{{ formErrors.full_name }}</span>
            </div>

            <div class="field">
                <label>Должность</label>
                <input v-model="form.position" placeholder="Прораб, мастер, инженер..." />
            </div>

            <div class="field">
                <label>Телефон</label>
                <input v-model="form.phone" placeholder="+7 (999) 000-00-00" type="tel" />
            </div>

            <div class="modal-actions">
                <button class="btn-save" @click="save">
                    {{ isEditing ? 'Сохранить' : 'Добавить' }}
                </button>
                <button class="btn-cancel" @click="showModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>
.emp-page {
    padding: 40px;
    font-family: Arial, sans-serif;
    background: var(--c-bg, #f8fafc);
    min-height: 100vh;
    color: var(--c-text, #1e293b);
}

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast  { padding: 12px 18px; border-radius: 10px; color: white; font-size: 14px; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }

/* Top bar */
.top-bar { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; gap: 16px; }
.top-bar h1  { margin: 0 0 4px; font-size: 28px; }
.subtitle    { margin: 0; color: var(--c-text-sub, #94a3b8); font-size: 14px; }

.btn-add {
    background: #1e5fa8; color: white; border: none;
    padding: 12px 22px; border-radius: 10px;
    font-size: 14px; font-weight: 600; cursor: pointer; white-space: nowrap;
}
.btn-add:hover { background: #164f8f; }

/* Search */
.search-row {
    display: flex; align-items: center; gap: 12px; margin-bottom: 20px;
}
.search-input {
    flex: 1; padding: 11px 16px; border-radius: 10px;
    border: 1px solid var(--c-border, #e2e8f0);
    font-size: 14px; background: var(--c-input, white);
    color: var(--c-text, #1e293b);
}
.count-badge {
    padding: 6px 14px; background: var(--c-card-alt, #f1f5f9);
    border-radius: 20px; font-size: 13px; color: var(--c-text-sub, #64748b);
    white-space: nowrap;
}

/* Skeleton */
.skel-list { display: flex; flex-direction: column; gap: 10px; }
.skel-row  {
    height: 56px; border-radius: 10px;
    background: linear-gradient(90deg, var(--c-skel-a, #f1f5f9) 25%, var(--c-skel-b, #e2e8f0) 50%, var(--c-skel-a, #f1f5f9) 75%);
    background-size: 200% 100%; animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

/* Empty */
.empty { text-align: center; padding: 60px; color: var(--c-text-sub, #94a3b8); }
.empty-icon { font-size: 56px; margin-bottom: 12px; }

/* Table */
.table-wrap {
    background: var(--c-card, white);
    border-radius: 16px;
    box-shadow: 0 2px 12px var(--c-shadow, rgba(0,0,0,0.06));
    overflow: hidden;
}
table { width: 100%; border-collapse: collapse; }
thead tr { background: var(--c-card-alt, #f8fafc); }
th {
    padding: 14px 16px; text-align: left;
    font-size: 12px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.5px; color: var(--c-text-sub, #64748b);
    border-bottom: 1px solid var(--c-border, #e2e8f0);
}
td { padding: 14px 16px; border-bottom: 1px solid var(--c-border, #f1f5f9); vertical-align: middle; }
tbody tr:last-child td { border-bottom: none; }
tbody tr:hover td { background: var(--c-hover, #f8fafc); }

.td-num   { color: var(--c-text-muted, #94a3b8); font-size: 13px; width: 40px; }
.td-name  { display: flex; align-items: center; gap: 10px; font-weight: 600; }
.avatar   {
    width: 34px; height: 34px; border-radius: 50%;
    background: #1e5fa8; color: white;
    display: flex; align-items: center; justify-content: center;
    font-size: 15px; font-weight: 700; flex-shrink: 0;
}
.td-pos   { color: var(--c-text-sub, #64748b); font-size: 14px; }
.td-phone a { color: #1e5fa8; text-decoration: none; }
.td-phone a:hover { text-decoration: underline; }
.td-date  { color: var(--c-text-muted, #94a3b8); font-size: 13px; }

.td-actions { display: flex; gap: 6px; }
button { cursor: pointer; border: none; font-size: 15px; transition: opacity 0.2s; }
button:hover { opacity: 0.75; }
.btn-edit { background: transparent; padding: 6px; border-radius: 6px; }
.btn-del  { background: transparent; padding: 6px; border-radius: 6px; }
.btn-edit:hover { background: #fef9c3; opacity: 1; }
.btn-del:hover  { background: #fee2e2; opacity: 1; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 999;
}
.modal-content {
    background: var(--c-card, white); width: 440px;
    padding: 36px; border-radius: 20px;
    display: flex; flex-direction: column; gap: 16px;
    position: relative; color: var(--c-text, #1e293b);
}
.modal-content h2 { margin: 0; font-size: 18px; }
.close-x {
    position: absolute; top: 16px; right: 16px;
    width: 30px; height: 30px; padding: 0;
    background: var(--c-card-alt, #f1f5f9); color: var(--c-text-sub, #64748b);
    border-radius: 50%; font-size: 14px; cursor: pointer;
}

.field { display: flex; flex-direction: column; gap: 5px; }
.field label { font-size: 13px; font-weight: 500; color: var(--c-text-sub, #64748b); }
input {
    padding: 11px 14px; border-radius: 10px;
    border: 1px solid var(--c-border, #e2e8f0); font-size: 14px;
    font-family: inherit; background: var(--c-input, white); color: var(--c-text, #1e293b);
}
input.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; }

.modal-actions { display: flex; gap: 10px; margin-top: 4px; }
.btn-save   { flex: 1; padding: 12px; background: #1e5fa8; color: white; border-radius: 10px; font-size: 14px; font-weight: 600; }
.btn-cancel { flex: 1; padding: 12px; background: var(--c-card-alt, #f1f5f9); color: var(--c-text, #1e293b); border-radius: 10px; font-size: 14px; }
.btn-save:hover   { background: #164f8f; }
.btn-cancel:hover { opacity: 0.8; }

@media (max-width: 767px) {
    .emp-page  { padding: 16px; }
    .top-bar   { flex-direction: column; }
    .table-wrap { overflow-x: auto; }
    .modal-content { width: 92vw; padding: 24px; }
}
</style>
