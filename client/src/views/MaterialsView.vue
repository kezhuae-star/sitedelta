<script setup>
import { ref, computed, onMounted } from 'vue'
import { API_BASE } from '@/utils/config.js'
import ExcelActions from '@/components/ExcelActions.vue'

// --- State ---
const materials = ref([])
const projectsList = ref([]) // Список проектов, загружаемый с бэкенда (/api/projects)
const isLoading = ref(false)
const searchQuery = ref('')

// Modal: add
const showModal = ref(false)
const name = ref('')
const projectId = ref('')  // Хранит ID выбранного проекта
const received = ref('')
const expense = ref('')
const unit = ref('т')
const formErrors = ref({})

// Modal: edit
const showEditModal = ref(false)
const editingMaterial = ref(null)
const editName = ref('')
const editProjectId = ref('') // Хранит ID выбранного проекта при редактировании
const editReceived = ref('')
const editExpense = ref('')
const editUnit = ref('т')
const editErrors = ref({})

// Toasts
const toasts = ref([])

// --- Helpers ---
function getToken() {
    return localStorage.getItem('token')
}

function showToast(message, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, message, type })
    setTimeout(() => {
        toasts.value = toasts.value.filter(t => t.id !== id)
    }, 3000)
}

// Расчет остатка и статуса динамически на фронтенде
function getStatus(received, expense) {
    const rest = Number(received) - Number(expense)
    if (rest <= 0) return { text: 'Нет', class: 'status-none' }
    if (rest < 40) return { text: 'Мало', class: 'status-low' }
    return { text: 'Норма', class: 'status-ok' }
}

// Поиск названия проекта по его ID для отображения в таблице
function getProjectName(id) {
    const project = projectsList.value.find(p => p.id === id)
    return project ? project.name : '—'
}

// --- Validation ---
function validateForm(n, pId, rec, exp, errorsRef) {
    const errors = {}
    if (!n.trim()) errors.name = 'Введите название'
    if (!pId) errors.projectId = 'Выберите строительный объект'
    
    if (!rec.toString().trim() || isNaN(rec) || Number(rec) < 0) {
        errors.received = 'Введите корректное число'
    }
    if (!exp.toString().trim() || isNaN(exp) || Number(exp) < 0) {
        errors.expense = 'Введите корректное число'
    } else if (Number(exp) > Number(rec)) {
        errors.expense = 'Списано не может быть больше, чем поступило'
    }
    
    errorsRef.value = errors
    return Object.keys(errors).length === 0
}

// --- Load Data ---
async function loadProjects() {
    try {
        const res = await fetch(`${API_BASE}/api/projects`, {
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error('Ошибка загрузки объектов')
        projectsList.value = await res.json()
    } catch (e) {
        showToast(e.message || 'Не удалось загрузить объекты', 'error')
    }
}

async function loadMaterials() {
    isLoading.value = true
    try {
        const res = await fetch(`${API_BASE}/api/materials`, {
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error('Ошибка загрузки')
        materials.value = await res.json()
    } catch (e) {
        showToast(e.message || 'Не удалось загрузить материалы', 'error')
    } finally {
        isLoading.value = false
    }
}

// --- Add ---
async function addMaterial() {
    if (!validateForm(name.value, projectId.value, received.value, expense.value, formErrors)) return
    try {
        const res = await fetch(`${API_BASE}/api/materials`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify({
                name: name.value,
                project_id: Number(projectId.value),
                received: Number(received.value),
                expense: Number(expense.value),
                unit: unit.value
            })
        })
        if (!res.ok) throw new Error('Ошибка при добавлении')
        showModal.value = false
        resetAddForm()
        showToast('Материал добавлен')
        loadMaterials()
    } catch (e) {
        showToast(e.message || 'Не удалось добавить материал', 'error')
    }
}

function resetAddForm() {
    name.value = ''
    projectId.value = ''
    received.value = ''
    expense.value = ''
    unit.value = 'т'
    formErrors.value = {}
}

function closeAddModal() {
    showModal.value = false
    resetAddForm()
}

// --- Edit ---
function openEditModal(material) {
    editingMaterial.value = material
    editName.value = material.name
    editProjectId.value = material.project_id || ''
    editReceived.value = material.received || 0
    editExpense.value = material.expense || 0
    editUnit.value = material.unit || 'т'
    editErrors.value = {}
    showEditModal.value = true
}

async function saveMaterial() {
    if (!validateForm(editName.value, editProjectId.value, editReceived.value, editExpense.value, editErrors)) return
    try {
        const res = await fetch(`${API_BASE}/api/materials/${editingMaterial.value.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify({
                name: editName.value,
                project_id: Number(editProjectId.value),
                received: Number(editReceived.value),
                expense: Number(editExpense.value),
                unit: editUnit.value
            })
        })
        if (!res.ok) throw new Error('Ошибка при сохранении')
        showEditModal.value = false
        showToast('Материал обновлён')
        loadMaterials()
    } catch (e) {
        showToast(e.message || 'Не удалось обновить материал', 'error')
    }
}

// --- Delete ---
async function deleteMaterial(id) {
    const confirmed = confirm('Удалить материал?')
    if (!confirmed) return
    const backup = [...materials.value]
    materials.value = materials.value.filter(m => m.id !== id)
    try {
        const res = await fetch(`${API_BASE}/api/materials/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error('Ошибка при удалении')
        showToast('Материал удалён')
    } catch (e) {
        materials.value = backup
        showToast(e.message || 'Не удалось удалить материал', 'error')
    }
}

// --- Search ---
const filteredMaterials = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    if (!q) return materials.value
    return materials.value.filter(m => {
        const matName = m.name.toLowerCase()
        const projName = getProjectName(m.project_id).toLowerCase()
        return matName.includes(q) || projName.includes(q)
    })
})

onMounted(() => {
    loadProjects()
    loadMaterials()
})
</script>

<template>
<div class="materials-page">

    <div class="toasts">
        <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.type">
            {{ toast.message }}
        </div>
    </div>

    <div class="module-header">
        <h1>Модуль учёта строительных материалов</h1>
        <div class="top-right">
            <ExcelActions entity="materials" label="Материалы" @imported="loadData" />
            <button class="btn-add" @click="showModal = true">+ Добавить запись</button>
        </div>
    </div>

    <div class="search-bar">
        <input v-model="searchQuery" placeholder="Поиск по названию материала или строительному объекту..." />
    </div>

    <div v-if="isLoading" class="skeleton-table">
        <div v-for="i in 4" :key="i" class="skeleton-row" />
    </div>

    <div v-else-if="!filteredMaterials.length" class="empty-state">
        <div class="empty-icon">📦</div>
        <p v-if="searchQuery">Ничего не найдено по запросу «{{ searchQuery }}»</p>
        <p v-else>Материалов пока нет. Добавьте первый!</p>
    </div>

    <div v-else class="table-container">
        <table class="materials-table">
            <thead>
                <tr>
                    <th>Материал</th>
                    <th>Объект</th>
                    <th>Поступило</th>
                    <th>Списано</th>
                    <th>Остаток</th>
                    <th>Статус</th>
                    <th class="actions-col">Действия</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="material in filteredMaterials" :key="material.id">
                    <td class="font-semibold">{{ material.name }}</td>
                    <td>{{ getProjectName(material.project_id) }}</td>
                    <td>{{ material.received }} {{ material.unit }}</td>
                    <td>{{ material.expense }} {{ material.unit }}</td>
                    <td class="font-semibold">
                        {{ material.received - material.expense }} {{ material.unit }}
                    </td>
                    <td>
                        <span class="status-badge" :class="getStatus(material.received, material.expense).class">
                            <span class="dot"></span>
                            {{ getStatus(material.received, material.expense).text }}
                        </span>
                    </td>
                    <td>
                        <div class="table-actions">
                            <button class="btn-icon edit" @click="openEditModal(material)" title="Редактировать">✏️</button>
                            <button class="btn-icon delete" @click="deleteMaterial(material.id)" title="Удалить">🗑️</button>
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <div v-if="showModal" class="modal">
        <div class="modal-content">
            <h2>Добавление материала</h2>

            <div class="field">
                <label>Название материала</label>
                <input v-model="name" placeholder="Например: Цемент М400" :class="{ error: formErrors.name }" />
                <span v-if="formErrors.name" class="field-error">{{ formErrors.name }}</span>
            </div>

            <div class="field">
                <label>Строительный объект</label>
                <select v-model="projectId" :class="{ error: formErrors.projectId }">
                    <option value="" disabled selected>Выберите объект из списка...</option>
                    <option v-for="project in projectsList" :key="project.id" :value="project.id">
                        {{ project.name }}
                    </option>
                </select>
                <span v-if="formErrors.projectId" class="field-error">{{ formErrors.projectId }}</span>
            </div>

            <div class="row-fields">
                <div class="field">
                    <label>Поступило</label>
                    <input v-model="received" type="number" placeholder="0" :class="{ error: formErrors.received }" />
                    <span v-if="formErrors.received" class="field-error">{{ formErrors.received }}</span>
                </div>
                <div class="field">
                    <label>Списано</label>
                    <input v-model="expense" type="number" placeholder="0" :class="{ error: formErrors.expense }" />
                    <span v-if="formErrors.expense" class="field-error">{{ formErrors.expense }}</span>
                </div>
                <div class="field units-field">
                    <label>Ед. изм.</label>
                    <select v-model="unit">
                        <option value="т">т</option>
                        <option value="шт">шт</option>
                        <option value="м">м</option>
                        <option value="м³">м³</option>
                    </select>
                </div>
            </div>

            <div class="modal-actions">
                <button class="btn-save" @click="addMaterial">Добавить</button>
                <button class="btn-cancel" @click="closeAddModal">Отмена</button>
            </div>
        </div>
    </div>

    <div v-if="showEditModal" class="modal">
        <div class="modal-content">
            <h2>Редактирование материала</h2>

            <div class="field">
                <label>Название материала</label>
                <input v-model="editName" :class="{ error: editErrors.name }" />
                <span v-if="editErrors.name" class="field-error">{{ editErrors.name }}</span>
            </div>

            <div class="field">
                <label>Строительный объект</label>
                <select v-model="editProjectId" :class="{ error: editErrors.projectId }">
                    <option value="" disabled>Выберите объект из списка...</option>
                    <option v-for="project in projectsList" :key="project.id" :value="project.id">
                        {{ project.name }}
                    </option>
                </select>
                <span v-if="editErrors.projectId" class="field-error">{{ editErrors.projectId }}</span>
            </div>

            <div class="row-fields">
                <div class="field">
                    <label>Поступило</label>
                    <input v-model="editReceived" type="number" :class="{ error: editErrors.received }" />
                    <span v-if="editErrors.received" class="field-error">{{ editErrors.received }}</span>
                </div>
                <div class="field">
                    <label>Списано</label>
                    <input v-model="editExpense" type="number" :class="{ error: editErrors.expense }" />
                    <span v-if="editErrors.expense" class="field-error">{{ editErrors.expense }}</span>
                </div>
                <div class="field units-field">
                    <label>Ед. изм.</label>
                    <select v-model="editUnit">
                        <option value="т">т</option>
                        <option value="шт">шт</option>
                        <option value="м">м</option>
                        <option value="м³">м³</option>
                    </select>
                </div>
            </div>

            <div class="modal-actions">
                <button class="btn-save" @click="saveMaterial">Сохранить</button>
                <button class="btn-cancel" @click="showEditModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

.materials-page {
    padding: 40px;
    font-family: 'Inter', sans-serif;
    background-color: #f8fafc;
    min-height: 100vh;
    color: #1e293b;
}

/* --- Заголовок --- */
.module-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
    border-left: 5px solid #0f3460;
    padding-left: 15px;
}

.module-header h1 {
    font-size: 28px;
    color: #0f3460;
    font-weight: 700;
    margin: 0;
}

/* --- Поиск --- */
.search-bar {
    margin-bottom: 24px;
}

.search-bar input {
    width: 100%;
    padding: 12px 16px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    font-size: 15px;
    outline: none;
    transition: border-color 0.2s;
}

.search-bar input:focus {
    border-color: #0f3460;
}

/* --- Таблица --- */
.table-container {
    background: white;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
}

.materials-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 15px;
}

.materials-table th {
    background-color: #0f3460;
    color: white;
    font-weight: 500;
    padding: 16px 20px;
    font-size: 14px;
}

.materials-table td {
    padding: 16px 20px;
    border-bottom: 1px solid #f1f5f9;
    color: #334155;
    vertical-align: middle;
}

.materials-table tbody tr:nth-child(even) {
    background-color: #f8fafc;
}

.materials-table tbody tr:hover {
    background-color: #f1f5f9;
}

.font-semibold {
    font-weight: 600;
    color: #0f3460;
}

/* --- Бейджи Статусов --- */
.status-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 14px;
}

.status-badge .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
}

.status-low { color: #f59e0b; }
.status-low .dot { background-color: #f59e0b; }

.status-ok { color: #475569; }
.status-ok .dot { background-color: #94a3b8; }

.status-none { color: #ef4444; }
.status-none .dot { background-color: #ef4444; }

/* --- Кнопки --- */
button {
    font-family: inherit;
    cursor: pointer;
    transition: all 0.2s;
}

.btn-add {
    background-color: #0f3460;
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 6px;
    font-weight: 500;
}

.btn-add:hover {
    background-color: #164275;
}

.table-actions {
    display: flex;
    gap: 8px;
}

.btn-icon {
    background: none;
    border: none;
    font-size: 16px;
    padding: 4px 8px;
    border-radius: 4px;
}

.btn-icon:hover {
    background-color: #e2e8f0;
}

.actions-col {
    text-align: center;
    width: 100px;
}

/* --- Скелетон --- */
.skeleton-table {
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.skeleton-row {
    height: 52px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
    border-radius: 6px;
}
@keyframes shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
}

/* --- Модальные окна --- */
.modal {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.4);
    backdrop-filter: blur(4px);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
}

.modal-content {
    background: white;
    width: 100%;
    max-width: 550px;
    padding: 32px;
    border-radius: 12px;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.modal-content h2 {
    margin: 0 0 8px 0;
    color: #0f3460;
}

.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.field label {
    font-size: 13px;
    font-weight: 500;
    color: #64748b;
}

.field input, .field select {
    padding: 10px 14px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    font-size: 15px;
    outline: none;
    background-color: white;
}

.field input:focus, .field select:focus {
    border-color: #0f3460;
}

.row-fields {
    display: grid;
    grid-template-columns: 2fr 2fr 1fr;
    gap: 12px;
}

.units-field select {
    height: 100%;
}

input.error, select.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; }

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 12px;
}

.btn-save {
    background-color: #22c55e;
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 6px;
    font-weight: 500;
}

.btn-cancel {
    background-color: #e2e8f0;
    color: #475569;
    border: none;
    padding: 10px 20px;
    border-radius: 6px;
    font-weight: 500;
}

/* --- Тосты --- */
.toasts {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 1100;
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.toast {
    padding: 12px 20px;
    border-radius: 6px;
    color: white;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
}
.toast.success { background-color: #22c55e; }
.toast.error { background-color: #ef4444; }

.empty-state {
    text-align: center;
    padding: 60px 20px;
    color: #94a3b8;
}
.empty-icon { font-size: 48px; margin-bottom: 12px; }
</style>