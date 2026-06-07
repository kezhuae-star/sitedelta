<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { API_BASE } from '@/utils/config.js'
import EmployeePicker from '@/components/EmployeePicker.vue'
import ExcelActions   from '@/components/ExcelActions.vue'
import AddressPicker  from '@/components/AddressPicker.vue'

const projects = ref([])
const tasks = ref([])
const materials = ref([])
const isLoading = ref(false)
const searchQuery = ref('')
const filterStatus = ref('')

const showModal = ref(false)
const name = ref('')
const address = ref('')
const lat     = ref(null)
const lng     = ref(null)
const type = ref('')
const customer = ref('')
const description = ref('')
const status = ref('В работе')
const startDate = ref('')
const endDate = ref('')
const responsible = ref('')
const formErrors = ref({})

const showEditModal = ref(false)
const editingProject = ref(null)
const editName = ref('')
const editAddress = ref('')
const editLat     = ref(null)
const editLng     = ref(null)
const editType = ref('')
const editCustomer = ref('')
const editDescription = ref('')
const editStatus = ref('')
const editStartDate = ref('')
const editEndDate = ref('')
const editResponsible = ref('')
const editErrors = ref({})

const selectedProject = ref(null)
const toasts     = ref([])
const employees  = ref([])

// --- Материалы объекта ---
const showMaterialsModal = ref(false)
const materialsProject = ref(null)
const matOperation = ref('income') // income | writeoff | transfer
const matForm = ref({ material_id: null, amount: 0, to_project_id: null, note: '' })
const matErrors = ref({})
const showAddMaterialModal = ref(false)
const newMatForm = ref({ name: '', received: 0, expense: 0, unit: 'т' })
const newMatErrors = ref({})

const STATUS_OPTIONS = ['В работе', 'На паузе', 'Завершён']

const STATUS_COLORS = {
    'В работе': { bg: '#dcfce7', text: '#16a34a' },
    'На паузе': { bg: '#fef9c3', text: '#ca8a04' },
    'Завершён':  { bg: '#e0f2fe', text: '#0369a1' }
}

function getToken() { return localStorage.getItem('token') }

function showToast(message, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, message, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

function statusStyle(s) {
    const c = STATUS_COLORS[s] || { bg: '#f1f5f9', text: '#64748b' }
    return { backgroundColor: c.bg, color: c.text }
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

// Задачи проекта
function projectTasks(projectId) {
    return tasks.value.filter(t => t.project_id == projectId)
}
function projectTasksDone(projectId) {
    return projectTasks(projectId).filter(t => t.status === 'Выполнено').length
}

// Материалы проекта — краткий список
function projectMaterials(projectId) {
    return materials.value.filter(m => m.project_id == projectId).slice(0, 3)
}

function handleKeydown(e) { if (e.key === 'Escape') closeAll() }

function closeAll() {
    showModal.value = false
    showEditModal.value = false
    selectedProject.value = null
    formErrors.value = {}
    editErrors.value = {}
}

onMounted(() => {
    loadAll()
    window.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))

async function loadAll() {
    isLoading.value = true
    try {
        const [pRes, tRes, mRes, eRes] = await Promise.all([
            fetch(`${API_BASE}/api/projects`,  { headers: { Authorization: `Bearer ${getToken()}` } }),
            fetch(`${API_BASE}/api/tasks`,     { headers: { Authorization: `Bearer ${getToken()}` } }),
            fetch(`${API_BASE}/api/materials`, { headers: { Authorization: `Bearer ${getToken()}` } }),
            fetch(`${API_BASE}/api/employees`, { headers: { Authorization: `Bearer ${getToken()}` } }),
        ])
        projects.value  = await pRes.json()
        tasks.value     = await tRes.json()
        materials.value = await mRes.json()
        employees.value = await eRes.json()
    } catch (e) {
        showToast('Не удалось загрузить данные', 'error')
    } finally {
        isLoading.value = false
    }
}

function onEmployeeAdded(emp) {
    if (!employees.value.find(e => e.id === emp.id)) {
        employees.value = [...employees.value, emp].sort((a, b) => a.full_name.localeCompare(b.full_name))
    }
}

function validate(fields, errorsRef) {
    const errors = {}
    if (!fields.name?.trim())    errors.name    = 'Введите название'
    if (!fields.address?.trim()) errors.address = 'Введите адрес'
    errorsRef.value = errors
    return !Object.keys(errors).length
}

async function addProject() {
    if (!validate({ name: name.value, address: address.value }, formErrors)) return
    try {
        const res = await fetch(`${API_BASE}/api/projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
                name: name.value, address: address.value,
                lat: lat.value, lng: lng.value,
                type: type.value,
                customer: customer.value, description: description.value,
                status: status.value, start_date: startDate.value || null,
                end_date: endDate.value || null, responsible: responsible.value
            })
        })
        if (!res.ok) throw new Error('Ошибка при создании')
        showModal.value = false
        resetAddForm()
        showToast('Объект создан')
        loadAll()
    } catch (e) { showToast(e.message, 'error') }
}

function resetAddForm() {
    name.value = ''; address.value = ''; lat.value = null; lng.value = null
    type.value = ''; customer.value = ''
    description.value = ''; status.value = 'В работе'
    startDate.value = ''; endDate.value = ''; responsible.value = ''
    formErrors.value = {}
}

function closeAddModal() { showModal.value = false; resetAddForm() }

function openEditModal(project) {
    editingProject.value = project
    editName.value    = project.name
    editAddress.value = project.address
    editLat.value     = project.lat   || null
    editLng.value     = project.lng   || null
    editType.value = project.type || ''
    editCustomer.value = project.customer || ''
    editDescription.value = project.description || ''
    editStatus.value = project.status || 'В работе'
    editStartDate.value = project.start_date ? project.start_date.split('T')[0] : ''
    editEndDate.value = project.end_date ? project.end_date.split('T')[0] : ''
    editResponsible.value = project.responsible || ''
    editErrors.value = {}
    showEditModal.value = true
}

async function saveProject() {
    if (!validate({ name: editName.value, address: editAddress.value }, editErrors)) return
    try {
        const res = await fetch(`${API_BASE}/api/projects/${editingProject.value.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
                name: editName.value, address: editAddress.value,
                lat: editLat.value, lng: editLng.value,
                type: editType.value,
                customer: editCustomer.value, description: editDescription.value,
                status: editStatus.value, start_date: editStartDate.value || null,
                end_date: editEndDate.value || null, responsible: editResponsible.value
            })
        })
        if (!res.ok) throw new Error('Ошибка при сохранении')
        showEditModal.value = false
        showToast('Объект обновлён')
        loadAll()
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteProject(id) {
    if (!confirm('Удалить объект?')) return
    const backup = [...projects.value]
    projects.value = projects.value.filter(p => p.id !== id)
    try {
        const res = await fetch(`${API_BASE}/api/projects/${id}`, {
            method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error()
        showToast('Объект удалён')
    } catch {
        projects.value = backup
        showToast('Не удалось удалить объект', 'error')
    }
}

// --- Материалы объекта ---
function openMaterialsModal(project) {
    materialsProject.value = project
    matForm.value = { material_id: null, amount: 0, to_project_id: null, note: '' }
    matErrors.value = {}
    matOperation.value = 'income'
    showMaterialsModal.value = true
}

function projectMaterialsList(projectId) {
    return materials.value.filter(m => m.project_id == projectId)
}

function validateMatOperation() {
    const e = {}
    if (!matForm.value.material_id) e.material_id = 'Выберите материал'
    if (!matForm.value.amount || Number(matForm.value.amount) <= 0) e.amount = 'Введите количество'
    if (matOperation.value === 'transfer' && !matForm.value.to_project_id) e.to_project_id = 'Выберите объект назначения'
    matErrors.value = e
    return !Object.keys(e).length
}

async function applyOperation() {
    if (!validateMatOperation()) return
    const mat = materials.value.find(m => m.id == matForm.value.material_id)
    if (!mat) return
    const amount = Number(matForm.value.amount)

    let newReceived = Number(mat.received)
    let newExpense  = Number(mat.expense)

    if (matOperation.value === 'income') {
        newReceived += amount
    } else if (matOperation.value === 'writeoff') {
        if (amount > newReceived - newExpense) {
            matErrors.value.amount = 'Нельзя списать больше остатка'
            return
        }
        newExpense += amount
    } else if (matOperation.value === 'transfer') {
        if (amount > newReceived - newExpense) {
            matErrors.value.amount = 'Нельзя переместить больше остатка'
            return
        }
        // Уменьшаем у текущего объекта
        newExpense += amount
        // Добавляем на целевой объект — ищем тот же материал
        const targetMat = materials.value.find(
            m => m.project_id == matForm.value.to_project_id &&
                 m.name.toLowerCase() === mat.name.toLowerCase()
        )
        try {
            if (targetMat) {
                // Пополняем существующий
                await fetch(`${API_BASE}/api/materials/${targetMat.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
                    body: JSON.stringify({
                        ...targetMat,
                        received: Number(targetMat.received) + amount,
                        quantity: Number(targetMat.received) + amount - Number(targetMat.expense)
                    })
                })
            } else {
                // Создаём новый на целевом объекте
                await fetch(`${API_BASE}/api/materials`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
                    body: JSON.stringify({
                        name: mat.name, unit: mat.unit,
                        project_id: Number(matForm.value.to_project_id),
                        received: amount, expense: 0,
                        quantity: amount, supplier: mat.supplier || ''
                    })
                })
            }
        } catch { showToast('Ошибка при перемещении', 'error'); return }
    }

    try {
        const res = await fetch(`${API_BASE}/api/materials/${mat.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
                ...mat,
                received: newReceived,
                expense: newExpense,
                quantity: newReceived - newExpense
            })
        })
        if (!res.ok) throw new Error()
        const labels = { income: 'Приход оформлен', writeoff: 'Списание выполнено', transfer: 'Перемещение выполнено' }
        showToast(labels[matOperation.value])
        matForm.value = { material_id: null, amount: 0, to_project_id: null, note: '' }
        matErrors.value = {}
        loadAll()
    } catch { showToast('Ошибка операции', 'error') }
}

async function addMaterialToProject() {
    const e = {}
    if (!newMatForm.value.name.trim()) e.name = 'Введите название'
    if (Number(newMatForm.value.received) < 0) e.received = 'Введите корректное число'
    newMatErrors.value = e
    if (Object.keys(e).length) return

    try {
        const res = await fetch(`${API_BASE}/api/materials`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
                name: newMatForm.value.name,
                unit: newMatForm.value.unit,
                project_id: materialsProject.value.id,
                received: Number(newMatForm.value.received),
                expense: Number(newMatForm.value.expense) || 0,
                quantity: Number(newMatForm.value.received) - (Number(newMatForm.value.expense) || 0),
                supplier: ''
            })
        })
        if (!res.ok) throw new Error()
        showToast('Материал добавлен')
        newMatForm.value = { name: '', received: 0, expense: 0, unit: 'т' }
        showAddMaterialModal.value = false
        loadAll()
    } catch { showToast('Ошибка добавления', 'error') }
}

async function deleteMaterialFromProject(id) {
    if (!confirm('Удалить материал с объекта?')) return
    try {
        await fetch(`${API_BASE}/api/materials/${id}`, {
            method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` }
        })
        showToast('Материал удалён')
        loadAll()
    } catch { showToast('Ошибка удаления', 'error') }
}

function getStatus(rec, exp) {
    const rest = Number(rec) - Number(exp)
    if (rest <= 0) return { text: 'Нет', cls: 'status-none' }
    if (Number(rec) > 0 && rest / Number(rec) < 0.25) return { text: 'Мало', cls: 'status-low' }
    return { text: 'Норма', cls: 'status-ok' }
}

const filteredProjects = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return projects.value.filter(p => {
        const matchSearch = !q || p.name?.toLowerCase().includes(q) ||
            p.address?.toLowerCase().includes(q) || p.customer?.toLowerCase().includes(q)
        const matchStatus = !filterStatus.value || p.status === filterStatus.value
        return matchSearch && matchStatus
    })
})
</script>

<template>
<div class="projects-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.message }}</div>
    </div>

    <!-- Шапка -->
    <div class="top-bar">
        <h1>Строительные объекты</h1>
        <div class="top-right">
            <ExcelActions entity="projects" label="Объекты" @imported="loadAll" />
            <button class="btn-add" @click="showModal = true">+ Добавить объект</button>
        </div>
    </div>

    <!-- Поиск и фильтр -->
    <div class="controls">
        <input v-model="searchQuery" placeholder="Поиск по названию, адресу, заказчику..." class="search-input" />
        <select v-model="filterStatus" class="status-filter">
            <option value="">Все статусы</option>
            <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
        </select>
    </div>

    <!-- Скелетон -->
    <div v-if="isLoading" class="skeleton-list">
        <div v-for="i in 3" :key="i" class="skeleton-card" />
    </div>

    <!-- Пустое -->
    <div v-else-if="!filteredProjects.length" class="empty-state">
        <div class="empty-icon">🏗️</div>
        <p v-if="searchQuery || filterStatus">Ничего не найдено — измените фильтры</p>
        <p v-else>Объектов пока нет. Добавьте первый!</p>
    </div>

    <!-- Карточки -->
    <div v-else class="cards-grid">
        <div
            v-for="project in filteredProjects"
            :key="project.id"
            class="project-card"
        >
            <!-- Синяя шапка -->
            <div class="card-header">
                <span class="header-icon">🏗️</span>
                <span class="header-title">{{ project.name }}</span>
            </div>

            <!-- Тело карточки -->
            <div class="card-body">
                <div class="info-row">
                    <span class="info-label">Адрес</span>
                    <span class="info-value">{{ project.address }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Статус</span>
                    <span class="status-badge" :style="statusStyle(project.status || 'В работе')">
                        {{ project.status || 'В работе' }}
                    </span>
                </div>
                <div v-if="project.start_date" class="info-row">
                    <span class="info-label">Начало</span>
                    <span class="info-value bold">{{ formatDate(project.start_date) }}</span>
                </div>
                <div v-if="project.end_date" class="info-row">
                    <span class="info-label">Срок сдачи</span>
                    <span class="info-value bold">{{ formatDate(project.end_date) }}</span>
                </div>
                <div v-if="project.responsible" class="info-row">
                    <span class="info-label">Ответственный</span>
                    <span class="info-value bold">{{ project.responsible }}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Задач всего</span>
                    <span class="info-value bold">
                        {{ projectTasks(project.id).length }}
                        &nbsp;|&nbsp;
                        Завершено: {{ projectTasksDone(project.id) }}
                    </span>
                </div>
                <div v-if="projectMaterials(project.id).length" class="info-row">
                    <span class="info-label">Материалов</span>
                    <span class="info-value bold">
                        {{ projectMaterials(project.id).map(m => `${m.name}: ${m.received} ${m.unit}`).join(' / ') }}
                    </span>
                </div>
            </div>

            <!-- Действия -->
            <div class="card-actions">
                <button class="btn-details" @click="selectedProject = project">Подробнее</button>
                <button class="btn-materials" @click="openMaterialsModal(project)">📦 Материалы</button>
                <button class="btn-edit" @click="openEditModal(project)">✏️ Редактировать</button>
                <button class="btn-delete" @click="deleteProject(project.id)">Удалить</button>
            </div>
        </div>
    </div>

    <!-- Модалка: Добавление -->
    <div v-if="showModal" class="modal" @click.self="closeAddModal">
        <div class="modal-content">
            <h2>Создание объекта</h2>
            <div class="field">
                <input v-model="name" placeholder="Название *" :class="{ error: formErrors.name }" />
                <span v-if="formErrors.name" class="field-error">{{ formErrors.name }}</span>
            </div>
            <div class="field">
                <AddressPicker
                    v-model="address"
                    placeholder="Адрес объекта *"
                    :has-error="!!formErrors.address"
                    @coords="c => { lat = c.lat; lng = c.lng }"
                />
                <span v-if="formErrors.address" class="field-error">{{ formErrors.address }}</span>
                <span v-if="lat" class="field-coords">📍 {{ Number(lat).toFixed(5) }}, {{ Number(lng).toFixed(5) }}</span>
            </div>
            <input v-model="type" placeholder="Тип объекта" />
            <input v-model="customer" placeholder="Заказчик" />
            <EmployeePicker
                v-model="responsible"
                :employees="employees"
                placeholder="Ответственный — выберите или введите ФИО"
                @employee-added="onEmployeeAdded"
            />
            <div class="form-row">
                <div class="field">
                    <label class="select-label">Дата начала</label>
                    <input v-model="startDate" type="date" />
                </div>
                <div class="field">
                    <label class="select-label">Срок сдачи</label>
                    <input v-model="endDate" type="date" />
                </div>
            </div>
            <textarea v-model="description" placeholder="Описание" />
            <div class="field">
                <label class="select-label">Статус</label>
                <select v-model="status">
                    <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
                </select>
            </div>
            <div class="modal-actions">
                <button class="btn-save" @click="addProject">Создать</button>
                <button class="btn-cancel" @click="closeAddModal">Отмена</button>
            </div>
        </div>
    </div>

    <!-- Модалка: Редактирование -->
    <div v-if="showEditModal" class="modal" @click.self="showEditModal = false">
        <div class="modal-content">
            <h2>Редактирование объекта</h2>
            <div class="field">
                <input v-model="editName" placeholder="Название *" :class="{ error: editErrors.name }" />
                <span v-if="editErrors.name" class="field-error">{{ editErrors.name }}</span>
            </div>
            <div class="field">
                <AddressPicker
                    v-model="editAddress"
                    placeholder="Адрес объекта *"
                    :has-error="!!editErrors.address"
                    @coords="c => { editLat = c.lat; editLng = c.lng }"
                />
                <span v-if="editErrors.address" class="field-error">{{ editErrors.address }}</span>
                <span v-if="editLat" class="field-coords">📍 {{ Number(editLat).toFixed(5) }}, {{ Number(editLng).toFixed(5) }}</span>
            </div>
            <input v-model="editType" placeholder="Тип объекта" />
            <input v-model="editCustomer" placeholder="Заказчик" />
            <EmployeePicker
                v-model="editResponsible"
                :employees="employees"
                placeholder="Ответственный — выберите или введите ФИО"
                @employee-added="onEmployeeAdded"
            />
            <div class="form-row">
                <div class="field">
                    <label class="select-label">Дата начала</label>
                    <input v-model="editStartDate" type="date" />
                </div>
                <div class="field">
                    <label class="select-label">Срок сдачи</label>
                    <input v-model="editEndDate" type="date" />
                </div>
            </div>
            <textarea v-model="editDescription" placeholder="Описание" />
            <div class="field">
                <label class="select-label">Статус</label>
                <select v-model="editStatus">
                    <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
                </select>
            </div>
            <div class="modal-actions">
                <button class="btn-save" @click="saveProject">Сохранить</button>
                <button class="btn-cancel" @click="showEditModal = false">Отмена</button>
            </div>
        </div>
    </div>

    <!-- Модалка: Подробнее -->
    <div v-if="selectedProject" class="modal" @click.self="selectedProject = null">
        <div class="modal-content detail-modal">
            <button class="close-btn" @click="selectedProject = null">✕</button>

            <div class="detail-header">
                <span class="detail-icon">🏗️</span>
                <span class="detail-title">{{ selectedProject.name }}</span>
            </div>

            <div class="detail-body">
                <div class="detail-row">
                    <span class="detail-label">Адрес</span>
                    <span class="detail-value">{{ selectedProject.address }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Статус</span>
                    <span class="status-badge" :style="statusStyle(selectedProject.status || 'В работе')">
                        {{ selectedProject.status || 'В работе' }}
                    </span>
                </div>
                <div v-if="selectedProject.start_date" class="detail-row">
                    <span class="detail-label">Начало</span>
                    <span class="detail-value bold">{{ formatDate(selectedProject.start_date) }}</span>
                </div>
                <div v-if="selectedProject.end_date" class="detail-row">
                    <span class="detail-label">Срок сдачи</span>
                    <span class="detail-value bold">{{ formatDate(selectedProject.end_date) }}</span>
                </div>
                <div v-if="selectedProject.responsible" class="detail-row">
                    <span class="detail-label">Ответственный</span>
                    <span class="detail-value bold">{{ selectedProject.responsible }}</span>
                </div>
                <div v-if="selectedProject.type" class="detail-row">
                    <span class="detail-label">Тип</span>
                    <span class="detail-value">{{ selectedProject.type }}</span>
                </div>
                <div v-if="selectedProject.customer" class="detail-row">
                    <span class="detail-label">Заказчик</span>
                    <span class="detail-value">{{ selectedProject.customer }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Задач всего</span>
                    <span class="detail-value bold">
                        {{ projectTasks(selectedProject.id).length }}
                        &nbsp;|&nbsp; Завершено: {{ projectTasksDone(selectedProject.id) }}
                    </span>
                </div>
                <div v-if="projectMaterials(selectedProject.id).length" class="detail-row">
                    <span class="detail-label">Материалов</span>
                    <span class="detail-value bold">
                        {{ projectMaterials(selectedProject.id).map(m => `${m.name}: ${m.received} ${m.unit}`).join(' / ') }}
                    </span>
                </div>
                <div v-if="selectedProject.description" class="detail-row">
                    <span class="detail-label">Описание</span>
                    <span class="detail-value">{{ selectedProject.description }}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Создан</span>
                    <span class="detail-value">{{ new Date(selectedProject.created_at).toLocaleString('ru-RU') }}</span>
                </div>
            </div>
        </div>
    </div>

</div>
    <!-- Модалка: Управление материалами объекта -->
    <div v-if="showMaterialsModal && materialsProject" class="modal" @click.self="showMaterialsModal = false">
        <div class="modal-content materials-mgmt-modal">
            <button class="close-x" @click="showMaterialsModal = false">✕</button>
            <h2>📦 Материалы — {{ materialsProject.name }}</h2>

            <!-- Список материалов объекта -->
            <div class="mat-list" v-if="projectMaterialsList(materialsProject.id).length">
                <div class="mat-list-header">
                    <span>Материал</span>
                    <span>Поступило</span>
                    <span>Списано</span>
                    <span>Остаток</span>
                    <span>Статус</span>
                    <span></span>
                </div>
                <div
                    v-for="m in projectMaterialsList(materialsProject.id)"
                    :key="m.id"
                    class="mat-list-row"
                >
                    <span class="mat-name">{{ m.name }}</span>
                    <span>{{ m.received }} {{ m.unit }}</span>
                    <span>{{ m.expense }} {{ m.unit }}</span>
                    <span class="mat-rest">{{ Number(m.received) - Number(m.expense) }} {{ m.unit }}</span>
                    <span class="status-dot" :class="getStatus(m.received, m.expense).cls">
                        {{ getStatus(m.received, m.expense).text }}
                    </span>
                    <button class="btn-del-mat" @click="deleteMaterialFromProject(m.id)">✕</button>
                </div>
            </div>
            <div v-else class="mat-empty">Материалов на объекте нет</div>

            <!-- Добавить материал -->
            <div class="mat-section-title">Добавить материал на объект</div>
            <div v-if="!showAddMaterialModal">
                <button class="btn-add-mat" @click="showAddMaterialModal = true">+ Добавить новый материал</button>
            </div>
            <div v-else class="add-mat-form">
                <div class="form-row-3">
                    <div class="field">
                        <label>Название</label>
                        <input v-model="newMatForm.name" placeholder="Цемент М400" :class="{ error: newMatErrors.name }" />
                        <span v-if="newMatErrors.name" class="field-error">{{ newMatErrors.name }}</span>
                    </div>
                    <div class="field">
                        <label>Поступило</label>
                        <input v-model="newMatForm.received" type="number" placeholder="0" />
                    </div>
                    <div class="field">
                        <label>Ед. изм.</label>
                        <select v-model="newMatForm.unit">
                            <option>т</option><option>шт</option>
                            <option>м</option><option>м³</option><option>кг</option>
                        </select>
                    </div>
                </div>
                <div class="add-mat-actions">
                    <button class="btn-save-sm" @click="addMaterialToProject">Добавить</button>
                    <button class="btn-cancel-sm" @click="showAddMaterialModal = false">Отмена</button>
                </div>
            </div>

            <!-- Операции -->
            <div v-if="projectMaterialsList(materialsProject.id).length">
                <div class="mat-section-title">Операция с материалом</div>

                <!-- Тип операции -->
                <div class="op-tabs">
                    <button
                        v-for="op in [{ key: 'income', label: '📥 Приход' }, { key: 'writeoff', label: '📤 Списание' }, { key: 'transfer', label: '🔄 Перемещение' }]"
                        :key="op.key"
                        class="op-tab"
                        :class="{ active: matOperation === op.key }"
                        @click="matOperation = op.key"
                    >{{ op.label }}</button>
                </div>

                <div class="op-form">
                    <div class="field">
                        <label>Материал</label>
                        <select v-model="matForm.material_id" :class="{ error: matErrors.material_id }">
                            <option :value="null">Выберите материал...</option>
                            <option
                                v-for="m in projectMaterialsList(materialsProject.id)"
                                :key="m.id" :value="m.id"
                            >{{ m.name }} (остаток: {{ Number(m.received) - Number(m.expense) }} {{ m.unit }})</option>
                        </select>
                        <span v-if="matErrors.material_id" class="field-error">{{ matErrors.material_id }}</span>
                    </div>

                    <div class="field">
                        <label>Количество</label>
                        <input v-model="matForm.amount" type="number" placeholder="0" :class="{ error: matErrors.amount }" />
                        <span v-if="matErrors.amount" class="field-error">{{ matErrors.amount }}</span>
                    </div>

                    <div v-if="matOperation === 'transfer'" class="field">
                        <label>Переместить на объект</label>
                        <select v-model="matForm.to_project_id" :class="{ error: matErrors.to_project_id }">
                            <option :value="null">Выберите объект...</option>
                            <option
                                v-for="p in projects.filter(p => p.id !== materialsProject.id)"
                                :key="p.id" :value="p.id"
                            >{{ p.name }}</option>
                        </select>
                        <span v-if="matErrors.to_project_id" class="field-error">{{ matErrors.to_project_id }}</span>
                    </div>

                    <button class="btn-apply" @click="applyOperation">
                        {{ matOperation === 'income' ? '📥 Оформить приход' : matOperation === 'writeoff' ? '📤 Списать' : '🔄 Переместить' }}
                    </button>
                </div>
            </div>
        </div>
    </div>

</template>

<style scoped>

.projects-page { padding: 40px; font-family: Arial, sans-serif; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 14px 20px; border-radius: 12px; color: white; font-size: 14px; animation: slide-in 0.3s ease; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }
@keyframes slide-in { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: translateX(0); } }

/* Top bar */
.top-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.top-bar h1 { margin: 0; font-size: 28px; color: #1e293b; }

.btn-add {
    background: #1e5fa8; color: white; border: none;
    padding: 11px 22px; border-radius: 8px;
    font-size: 14px; font-weight: 600; cursor: pointer;
}
.btn-add:hover { background: #1a4f8f; }

/* Controls */
.controls { display: flex; gap: 12px; margin-bottom: 28px; }
.search-input {
    flex: 1; padding: 12px 16px;
    border-radius: 8px; border: 1px solid #cbd5e1; font-size: 15px;
}
.status-filter {
    padding: 12px 16px; border-radius: 8px;
    border: 1px solid #cbd5e1; font-size: 15px;
    background: white; cursor: pointer;
}

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 16px; }
.skeleton-card {
    height: 200px; border-radius: 12px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%; animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

/* Empty */
.empty-state { text-align: center; padding: 60px; color: #94a3b8; }
.empty-icon { font-size: 56px; margin-bottom: 12px; }

/* Cards grid */
.cards-grid { display: flex; flex-direction: column; gap: 20px; }

.project-card {
    background: white;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 2px 12px rgba(0,0,0,0.08);
}

/* Blue header like in presentation */
.card-header {
    background: #1e5fa8;
    color: white;
    padding: 16px 22px;
    display: flex;
    align-items: center;
    gap: 12px;
}
.header-icon { font-size: 20px; }
.header-title { font-size: 18px; font-weight: 700; }

/* Card body - info rows */
.card-body { padding: 0 22px; }

.info-row {
    display: flex;
    align-items: center;
    padding: 12px 0;
    border-bottom: 1px solid #f1f5f9;
    gap: 20px;
}
.info-row:last-child { border-bottom: none; }

.info-label {
    min-width: 140px;
    color: #94a3b8;
    font-size: 14px;
}
.info-value { color: #1e293b; font-size: 15px; }
.info-value.bold { font-weight: 700; }

/* Status badge */
.status-badge {
    padding: 4px 12px; border-radius: 20px;
    font-size: 13px; font-weight: 600;
}

/* Card actions */
.card-actions {
    display: flex; gap: 10px;
    padding: 16px 22px;
    background: #f8fafc;
    border-top: 1px solid #f1f5f9;
}

button { cursor: pointer; transition: opacity 0.2s; border: none; font-size: 14px; font-weight: 500; }
button:hover { opacity: 0.85; }

.btn-details { background: #1e5fa8; color: white; padding: 9px 18px; border-radius: 8px; }
.btn-edit    { background: #f59e0b; color: white; padding: 9px 18px; border-radius: 8px; }
.btn-delete  { background: #ef4444; color: white; padding: 9px 18px; border-radius: 8px; }
.btn-save    { background: #22c55e; color: white; padding: 11px 22px; border-radius: 8px; font-size: 15px; }
.btn-cancel  { background: #f1f5f9; color: #475569; padding: 11px 22px; border-radius: 8px; font-size: 15px; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 100;
}
.modal-content {
    background: white; width: 620px; max-height: 90vh; overflow-y: auto;
    border-radius: 16px; padding: 36px;
    display: flex; flex-direction: column; gap: 14px; position: relative;
}
.modal-content h2 { margin: 0 0 4px; color: #1e293b; }

/* Detail modal */
.detail-modal { padding: 0; overflow: hidden; }

.detail-header {
    background: #1e5fa8; color: white;
    padding: 20px 28px;
    display: flex; align-items: center; gap: 14px;
}
.detail-icon { font-size: 24px; }
.detail-title { font-size: 20px; font-weight: 700; }

.detail-body { padding: 0 28px 24px; }

.detail-row {
    display: flex; align-items: flex-start;
    padding: 14px 0;
    border-bottom: 1px solid #f1f5f9;
    gap: 24px;
}
.detail-row:last-child { border-bottom: none; }

.detail-label {
    min-width: 140px; color: #94a3b8;
    font-size: 14px; padding-top: 2px;
}
.detail-value { color: #1e293b; font-size: 15px; }
.detail-value.bold { font-weight: 700; }

.close-btn {
    position: absolute; top: 16px; right: 16px;
    width: 32px; height: 32px; padding: 0;
    background: rgba(255,255,255,0.2); color: white;
    border-radius: 50%; font-size: 14px;
    display: flex; align-items: center; justify-content: center;
    z-index: 1;
}
.close-btn:hover { background: rgba(255,255,255,0.3); opacity: 1; }

/* Form */
.field { display: flex; flex-direction: column; gap: 4px; }
.field-error  { font-size: 12px; color: #ef4444; }
.field-coords { font-size: 11px; color: #22c55e; font-weight: 600; }
.select-label { font-size: 13px; color: #64748b; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

input, textarea, select {
    padding: 12px 14px; border-radius: 8px;
    border: 1px solid #cbd5e1; font-size: 15px;
    font-family: inherit; background: white;
}
input.error { border-color: #ef4444; }
textarea { min-height: 100px; resize: vertical; }

.modal-actions { display: flex; gap: 12px; margin-top: 8px; }


/* Materials button */
.btn-materials { background: #8b5cf6; color: white; padding: 9px 18px; border-radius: 8px; }

/* Materials modal */
.materials-mgmt-modal {
    width: 700px !important;
    max-height: 85vh;
    gap: 16px !important;
}
.materials-mgmt-modal h2 { margin: 0 0 4px; color: #1e293b; font-size: 18px; }

.close-x {
    position: absolute; top: 16px; right: 16px;
    width: 30px; height: 30px; padding: 0;
    background: #f1f5f9; color: #64748b;
    border-radius: 50%; font-size: 14px; cursor: pointer;
}

/* Mat list */
.mat-list { border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; margin-bottom: 4px; }
.mat-list-header {
    display: grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr 32px;
    background: #0f3460; color: white;
    padding: 10px 14px; font-size: 12px; font-weight: 600; gap: 8px;
}
.mat-list-row {
    display: grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr 32px;
    padding: 11px 14px; font-size: 14px; gap: 8px;
    border-top: 1px solid #f1f5f9; align-items: center;
}
.mat-list-row:hover { background: #f8fafc; }
.mat-name { font-weight: 600; color: #1e293b; }
.mat-rest { font-weight: 700; color: #0f3460; }
.mat-empty { text-align: center; padding: 20px; color: #94a3b8; font-size: 14px; }

.status-dot { font-size: 12px; font-weight: 700; }
.status-ok   { color: #64748b; }
.status-low  { color: #f59e0b; }
.status-none { color: #ef4444; }

.btn-del-mat {
    background: #fee2e2; color: #dc2626;
    border: none; border-radius: 6px;
    font-size: 11px; padding: 4px 8px; cursor: pointer;
    width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
}

/* Add material form */
.mat-section-title {
    font-size: 13px; font-weight: 700;
    color: #64748b; text-transform: uppercase;
    letter-spacing: 0.5px; margin: 8px 0 6px;
}

.btn-add-mat {
    background: #f1f5f9; color: #0f3460;
    border: 2px dashed #cbd5e1;
    padding: 10px 18px; border-radius: 8px;
    font-size: 14px; font-weight: 600; cursor: pointer;
    width: 100%;
}
.btn-add-mat:hover { background: #e2e8f0; opacity: 1; }

.add-mat-form { background: #f8fafc; border-radius: 10px; padding: 14px; }
.form-row-3 { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; margin-bottom: 10px; }
.add-mat-actions { display: flex; gap: 8px; }
.btn-save-sm {
    background: #22c55e; color: white;
    border: none; padding: 9px 18px; border-radius: 8px;
    font-size: 13px; font-weight: 600; cursor: pointer;
}
.btn-cancel-sm {
    background: #f1f5f9; color: #64748b;
    border: none; padding: 9px 18px; border-radius: 8px;
    font-size: 13px; cursor: pointer;
}

/* Operation tabs */
.op-tabs { display: flex; gap: 6px; margin-bottom: 12px; }
.op-tab {
    padding: 8px 16px; border: 2px solid #e2e8f0;
    border-radius: 8px; background: white; color: #64748b;
    font-size: 13px; font-weight: 600; cursor: pointer;
    transition: all 0.2s;
}
.op-tab:hover { border-color: #0f3460; color: #0f3460; opacity: 1; }
.op-tab.active { background: #0f3460; color: white; border-color: #0f3460; }

.op-form { display: flex; flex-direction: column; gap: 10px; background: #f8fafc; border-radius: 10px; padding: 14px; }

.btn-apply {
    background: #0f3460; color: white;
    border: none; padding: 11px 20px;
    border-radius: 8px; font-size: 14px;
    font-weight: 600; cursor: pointer; align-self: flex-start;
}
.btn-apply:hover { background: #164275; opacity: 1; }

/* -------- Планшет -------- */
@media (max-width: 1023px) {
    .projects-page { padding: 28px; }
    .modal-content { width: min(680px, 92vw); }
}

/* -------- Мобайл -------- */
@media (max-width: 767px) {
    .projects-page { padding: 16px; }

    .top-bar {
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 16px;
    }
    .top-bar h1 { font-size: 20px; }
    .btn-add { width: 100%; }

    .controls { flex-direction: column; }
    .search-input { width: 100%; }
    .status-filter { width: 100%; }

    .card-actions {
        flex-wrap: wrap;
        gap: 8px;
    }
    .card-actions > button {
        flex: 1 1 calc(50% - 4px);
    }

    .info-label  { min-width: 100px; font-size: 13px; }
    .detail-label { min-width: 100px; font-size: 13px; }

    /* Модалки */
    .modal-content {
        width: 92vw;
        max-height: 88vh;
        padding: 20px;
        border-radius: 12px;
    }
    .materials-mgmt-modal { width: 92vw !important; }
    .form-row  { grid-template-columns: 1fr; }
    .form-row-3 { grid-template-columns: 1fr; }

    /* Таблица материалов — горизонтальный скролл */
    .mat-list { overflow-x: auto; }
    .mat-list-header,
    .mat-list-row { min-width: 500px; }

    /* Вкладки операций */
    .op-tabs { flex-wrap: wrap; }
    .op-tab { flex: 1 1 calc(50% - 3px); font-size: 12px; }
}
</style>