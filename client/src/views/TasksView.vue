<script setup>
import { ref, computed, onMounted } from 'vue'
import { API_BASE } from '@/utils/config.js'
import EmployeePicker from '@/components/EmployeePicker.vue'
import ExcelActions   from '@/components/ExcelActions.vue'

const tasks     = ref([])
const projects  = ref([])
const employees = ref([])
const loading   = ref(true)
const toasts = ref([])

// Filters
const filterProject = ref(null)
const filterStatus = ref('')
const filterStage = ref('')
const searchQuery = ref('')

// Modals
const showModal = ref(false)
const showDetailModal = ref(false)
const selectedTask = ref(null)

// Form
const form = ref({
    title: '',
    work_type: 'Бетонирование',
    stage: 'Фундамент',
    project_id: null,
    responsible: '',
    volume_plan: '',
    volume_unit: 'м³',
    volume_fact: '',
    deadline: '',
    priority: 'Средний',
    status: 'Назначена',
    description: '',
    progress_report: ''
})
const formErrors = ref({})
const isEditing = ref(false)

// Photos
const photoFiles = ref([])
const uploadingPhotos = ref(false)

const WORK_TYPES = [
    'Бетонирование', 'Армирование', 'Кладка', 'Монтаж конструкций',
    'Гидроизоляция', 'Утепление', 'Кровельные работы', 'Отделочные работы',
    'Электромонтажные работы', 'Сантехнические работы', 'Земляные работы',
    'Благоустройство', 'Демонтаж', 'Прочие работы'
]

const STAGES = [
    'Подготовительный', 'Фундамент', 'Каркас', 'Перекрытия',
    'Стены', 'Кровля', 'Фасад', 'Внутренняя отделка',
    'Инженерные системы', 'Благоустройство', 'Сдача объекта'
]

const STATUSES = ['Назначена', 'В работе', 'На проверке', 'Принята заказчиком', 'Приостановлена']

const STATUS_STYLE = {
    'Назначена':           { bg: '#f1f5f9', color: '#64748b' },
    'В работе':            { bg: '#fef9c3', color: '#ca8a04' },
    'На проверке':         { bg: '#e0f2fe', color: '#0369a1' },
    'Принята заказчиком':  { bg: '#dcfce7', color: '#16a34a' },
    'Приостановлена':      { bg: '#fee2e2', color: '#dc2626' },
}

const PRIORITY_COLOR = { 'Высокий': '#ef4444', 'Средний': '#f59e0b', 'Низкий': '#22c55e' }

function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

function isOverdue(task) {
    if (!task.deadline || task.status === 'Принята заказчиком') return false
    return new Date(task.deadline) < new Date()
}

function progressColor(pct) {
    if (pct >= 100) return '#22c55e'
    if (pct >= 60)  return '#0ea5e9'
    if (pct >= 30)  return '#f59e0b'
    return '#ef4444'
}

function calcProgress(task) {
    if (!task.volume_plan || !task.volume_fact) return 0
    return Math.min(Math.round((Number(task.volume_fact) / Number(task.volume_plan)) * 100), 100)
}

// --- Load ---
async function loadAll() {
    loading.value = true
    try {
        const [tRes, pRes, eRes] = await Promise.all([
            fetch(`${API_BASE}/api/tasks`,     { headers: { Authorization: `Bearer ${getToken()}` } }),
            fetch(`${API_BASE}/api/projects`,  { headers: { Authorization: `Bearer ${getToken()}` } }),
            fetch(`${API_BASE}/api/employees`, { headers: { Authorization: `Bearer ${getToken()}` } }),
        ])
        tasks.value     = await tRes.json()
        projects.value  = await pRes.json()
        employees.value = await eRes.json()
    } catch { showToast('Ошибка загрузки', 'error') }
    finally { loading.value = false }
}

// Когда через EmployeePicker добавили нового — добавляем в локальный список
function onEmployeeAdded(emp) {
    if (!employees.value.find(e => e.id === emp.id)) {
        employees.value = [...employees.value, emp].sort((a, b) => a.full_name.localeCompare(b.full_name))
    }
}

// --- Filter ---
const filteredTasks = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return tasks.value.filter(t => {
        const matchProject  = !filterProject.value  || t.project_id == filterProject.value
        const matchStatus   = !filterStatus.value   || t.status === filterStatus.value
        const matchStage    = !filterStage.value    || t.stage === filterStage.value
        const matchSearch   = !q || t.title?.toLowerCase().includes(q) || t.responsible?.toLowerCase().includes(q)
        return matchProject && matchStatus && matchStage && matchSearch
    })
})

// Stats
const stats = computed(() => ({
    total:     filteredTasks.value.length,
    inWork:    filteredTasks.value.filter(t => t.status === 'В работе').length,
    check:     filteredTasks.value.filter(t => t.status === 'На проверке').length,
    done:      filteredTasks.value.filter(t => t.status === 'Принята заказчиком').length,
    overdue:   filteredTasks.value.filter(t => isOverdue(t)).length,
}))

// --- Form ---
function openAddModal() {
    isEditing.value = false
    form.value = {
        title: '', work_type: 'Бетонирование', stage: 'Фундамент',
        project_id: null, responsible: '', volume_plan: '', volume_unit: 'м³',
        volume_fact: '', deadline: '', priority: 'Средний',
        status: 'Назначена', description: '', progress_report: ''
    }
    formErrors.value = {}
    photoFiles.value = []
    showModal.value = true
}

function openEditModal(task) {
    isEditing.value = true
    selectedTask.value = task
    form.value = {
        title: task.title, work_type: task.work_type || 'Бетонирование',
        stage: task.stage || 'Фундамент', project_id: task.project_id,
        responsible: task.responsible || '', volume_plan: task.volume_plan || '',
        volume_unit: task.volume_unit || 'м³', volume_fact: task.volume_fact || '',
        deadline: task.deadline ? task.deadline.split('T')[0] : '',
        priority: task.priority || 'Средний', status: task.status,
        description: task.description || '', progress_report: task.progress_report || ''
    }
    formErrors.value = {}
    photoFiles.value = []
    showModal.value = true
}

function openDetail(task) {
    selectedTask.value = task
    showDetailModal.value = true
}

function validate() {
    const e = {}
    if (!form.value.title.trim()) e.title = 'Введите название'
    if (!form.value.responsible.trim()) e.responsible = 'Укажите ответственного'
    formErrors.value = e
    return !Object.keys(e).length
}

async function saveTask() {
    if (!validate()) return
    try {
        const url = isEditing.value
            ? `${API_BASE}/api/tasks/${selectedTask.value.id}`
            : `${API_BASE}/api/tasks`
        const method = isEditing.value ? 'PUT' : 'POST'

        const body = {
            title: form.value.title,
            work_type: form.value.work_type,
            stage: form.value.stage,
            project_id: form.value.project_id || null,
            responsible: form.value.responsible,
            volume_plan: form.value.volume_plan || null,
            volume_unit: form.value.volume_unit,
            volume_fact: form.value.volume_fact || null,
            deadline: form.value.deadline || null,
            priority: form.value.priority,
            status: form.value.status,
            description: form.value.description,
            progress_report: form.value.progress_report
        }

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify(body)
        })
        if (!res.ok) throw new Error()

        // Загружаем фото если выбраны
        if (photoFiles.value.length > 0) {
            const taskId = isEditing.value ? selectedTask.value.id : (await res.json())?.id
            if (taskId) await uploadPhotos(taskId)
        }

        showToast(isEditing.value ? 'Работа обновлена' : 'Работа добавлена')
        showModal.value = false
        loadAll()
    } catch { showToast('Ошибка сохранения', 'error') }
}

// --- Photos ---
function onPhotoSelect(e) {
    photoFiles.value = Array.from(e.target.files)
}

async function uploadPhotos(taskId) {
    uploadingPhotos.value = true
    try {
        for (const file of photoFiles.value) {
            const fd = new FormData()
            fd.append('photo', file)
            fd.append('task_id', taskId)
            await fetch(`${API_BASE}/api/tasks/${taskId}/photos`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${getToken()}` },
                body: fd
            })
        }
        showToast('Фото загружены')
    } catch { showToast('Ошибка загрузки фото', 'error') }
    finally { uploadingPhotos.value = false }
}

async function uploadSinglePhoto(taskId, file) {
    const fd = new FormData()
    fd.append('photo', file)
    await fetch(`${API_BASE}/api/tasks/${taskId}/photos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd
    })
    showToast('Фото добавлено')
    loadAll()
}

async function deletePhoto(taskId, photoId) {
    if (!confirm('Удалить фото?')) return
    await fetch(`${API_BASE}/api/tasks/${taskId}/photos/${photoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` }
    })
    showToast('Фото удалено')
    loadAll()
    // Обновим selectedTask
    const updated = tasks.value.find(t => t.id === taskId)
    if (updated) selectedTask.value = updated
}

async function updateStatus(task, status) {
    try {
        await fetch(`${API_BASE}/api/tasks/${task.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({ ...task, status })
        })
        task.status = status
        if (selectedTask.value?.id === task.id) selectedTask.value.status = status
        showToast('Статус обновлён')
    } catch { showToast('Ошибка', 'error') }
}

async function deleteTask(id) {
    if (!confirm('Удалить запись о работе?')) return
    const backup = [...tasks.value]
    tasks.value = tasks.value.filter(t => t.id !== id)
    try {
        await fetch(`${API_BASE}/api/tasks/${id}`, {
            method: 'DELETE', headers: { Authorization: `Bearer ${getToken()}` }
        })
        showDetailModal.value = false
        showToast('Запись удалена')
    } catch {
        tasks.value = backup
        showToast('Ошибка удаления', 'error')
    }
}

function getPhotos(task) {
    if (task.photos && Array.isArray(task.photos)) return task.photos
    if (task.photo) return [{ id: 0, filename: task.photo }]
    return []
}

onMounted(loadAll)
</script>

<template>
<div class="tasks-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <!-- Шапка -->
    <div class="top-bar">
        <div>
            <h1>Журнал производства работ</h1>
            <p class="subtitle">Учёт выполнения строительных работ по объектам</p>
        </div>
        <div class="top-right">
            <ExcelActions entity="tasks" label="Журнал работ" @imported="loadAll" />
            <button class="btn-add" @click="openAddModal">+ Добавить работу</button>
        </div>
    </div>

    <!-- Статистика -->
    <div class="stats-row">
        <div class="stat-card"><div class="stat-val">{{ stats.total }}</div><div class="stat-label">Всего работ</div></div>
        <div class="stat-card yellow"><div class="stat-val">{{ stats.inWork }}</div><div class="stat-label">В работе</div></div>
        <div class="stat-card blue"><div class="stat-val">{{ stats.check }}</div><div class="stat-label">На проверке</div></div>
        <div class="stat-card green"><div class="stat-val">{{ stats.done }}</div><div class="stat-label">Принято</div></div>
        <div class="stat-card red"><div class="stat-val">{{ stats.overdue }}</div><div class="stat-label">Просрочено</div></div>
    </div>

    <!-- Фильтры -->
    <div class="filters">
        <input v-model="searchQuery" placeholder="Поиск по названию, ответственному..." class="filter-input" />
        <select v-model="filterProject" class="filter-select">
            <option :value="null">Все объекты</option>
            <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
        <select v-model="filterStatus" class="filter-select">
            <option value="">Все статусы</option>
            <option v-for="s in STATUSES" :key="s">{{ s }}</option>
        </select>
        <select v-model="filterStage" class="filter-select">
            <option value="">Все этапы</option>
            <option v-for="s in STAGES" :key="s">{{ s }}</option>
        </select>
    </div>

    <!-- Скелетон -->
    <div v-if="loading" class="skeleton-list">
        <div v-for="i in 4" :key="i" class="skeleton-row" />
    </div>

    <!-- Пустое -->
    <div v-else-if="!filteredTasks.length" class="empty">
        <div class="empty-icon">🏗️</div>
        <p>Работ нет — добавьте первую запись</p>
    </div>

    <!-- Список работ -->
    <div v-else class="works-list">
        <div v-for="task in filteredTasks" :key="task.id" class="work-card">

            <!-- Левая полоска приоритета -->
            <div class="priority-stripe" :style="{ background: PRIORITY_COLOR[task.priority] || '#94a3b8' }" />

            <div class="work-body">
                <!-- Шапка карточки -->
                <div class="work-header">
                    <div class="work-title-block">
                        <div class="work-type-badge">{{ task.work_type || 'Работа' }}</div>
                        <h3 class="work-title">{{ task.title }}</h3>
                    </div>
                    <span class="status-badge" :style="{ background: STATUS_STYLE[task.status]?.bg, color: STATUS_STYLE[task.status]?.color }">
                        {{ task.status }}
                    </span>
                </div>

                <!-- Мета -->
                <div class="work-meta">
                    <span v-if="task.project_name">🏗️ {{ task.project_name }}</span>
                    <span v-if="task.stage">📍 {{ task.stage }}</span>
                    <span v-if="task.responsible">👤 {{ task.responsible }}</span>
                    <span v-if="task.deadline" :class="{ 'text-red': isOverdue(task) }">
                        📅 {{ formatDate(task.deadline) }}
                        <span v-if="isOverdue(task)">⚠️</span>
                    </span>
                </div>

                <!-- Прогресс выполнения -->
                <div v-if="task.volume_plan" class="progress-block">
                    <div class="progress-labels">
                        <span>Объём: {{ task.volume_fact || 0 }} / {{ task.volume_plan }} {{ task.volume_unit }}</span>
                        <span class="progress-pct" :style="{ color: progressColor(calcProgress(task)) }">
                            {{ calcProgress(task) }}%
                        </span>
                    </div>
                    <div class="progress-bar">
                        <div
                            class="progress-fill"
                            :style="{ width: calcProgress(task) + '%', background: progressColor(calcProgress(task)) }"
                        />
                    </div>
                </div>

                <!-- Фото превью -->
                <div v-if="getPhotos(task).length" class="photo-preview">
                    <img
                        v-for="ph in getPhotos(task).slice(0,4)"
                        :key="ph.id || ph.filename"
                        :src="`${API_BASE}/uploads/${ph.filename || ph}`"
                        class="preview-thumb"
                        @click="openDetail(task)"
                    />
                    <div v-if="getPhotos(task).length > 4" class="more-photos" @click="openDetail(task)">
                        +{{ getPhotos(task).length - 4 }}
                    </div>
                </div>

                <!-- Действия -->
                <div class="work-actions">
                    <button class="btn-detail" @click="openDetail(task)">📋 Подробнее</button>
                    <button class="btn-edit" @click="openEditModal(task)">✏️ Изменить</button>
                    <button class="btn-del" @click="deleteTask(task.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== МОДАЛКА: ДОБАВИТЬ/РЕДАКТИРОВАТЬ ==================== -->
    <div v-if="showModal" class="modal" @click.self="showModal = false">
        <div class="modal-content">
            <h2>{{ isEditing ? 'Редактирование работы' : 'Новая запись о работе' }}</h2>

            <div class="field">
                <label>Наименование работы *</label>
                <input v-model="form.title" placeholder="Бетонирование фундаментной плиты" :class="{ error: formErrors.title }" />
                <span v-if="formErrors.title" class="field-error">{{ formErrors.title }}</span>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Вид работ</label>
                    <select v-model="form.work_type">
                        <option v-for="t in WORK_TYPES" :key="t">{{ t }}</option>
                    </select>
                </div>
                <div class="field">
                    <label>Этап строительства</label>
                    <select v-model="form.stage">
                        <option v-for="s in STAGES" :key="s">{{ s }}</option>
                    </select>
                </div>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Строительный объект</label>
                    <select v-model="form.project_id">
                        <option :value="null">Без объекта</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                </div>
                <div class="field">
                    <label>Ответственный мастер *</label>
                    <EmployeePicker
                        v-model="form.responsible"
                        :employees="employees"
                        :has-error="!!formErrors.responsible"
                        placeholder="Выберите или введите ФИО"
                        @employee-added="onEmployeeAdded"
                    />
                    <span v-if="formErrors.responsible" class="field-error">{{ formErrors.responsible }}</span>
                </div>
            </div>

            <div class="form-row-3">
                <div class="field">
                    <label>Объём план</label>
                    <input v-model="form.volume_plan" type="number" placeholder="100" />
                </div>
                <div class="field">
                    <label>Объём факт</label>
                    <input v-model="form.volume_fact" type="number" placeholder="0" />
                </div>
                <div class="field">
                    <label>Ед. изм.</label>
                    <select v-model="form.volume_unit">
                        <option>м³</option><option>м²</option><option>м</option>
                        <option>т</option><option>шт</option><option>кг</option>
                    </select>
                </div>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Срок выполнения</label>
                    <input v-model="form.deadline" type="date" />
                </div>
                <div class="field">
                    <label>Приоритет</label>
                    <select v-model="form.priority">
                        <option>Низкий</option>
                        <option>Средний</option>
                        <option>Высокий</option>
                    </select>
                </div>
            </div>

            <div class="field">
                <label>Статус</label>
                <select v-model="form.status">
                    <option v-for="s in STATUSES" :key="s">{{ s }}</option>
                </select>
            </div>

            <div class="field">
                <label>Описание / технология выполнения</label>
                <textarea v-model="form.description" placeholder="Описание работ, технологические требования..." />
            </div>

            <div class="field">
                <label>Отчёт о выполнении</label>
                <textarea v-model="form.progress_report" placeholder="Что выполнено, замечания..." />
            </div>

            <div class="field">
                <label>Фотоотчёт (можно несколько)</label>
                <input type="file" multiple accept="image/*" @change="onPhotoSelect" class="file-input" />
                <div v-if="photoFiles.length" class="file-list">
                    📷 Выбрано файлов: {{ photoFiles.length }}
                </div>
            </div>

            <div class="modal-actions">
                <button @click="saveTask" :disabled="uploadingPhotos">
                    {{ uploadingPhotos ? 'Загрузка фото...' : isEditing ? 'Сохранить' : 'Добавить' }}
                </button>
                <button class="cancel" @click="showModal = false">Отмена</button>
            </div>
        </div>
    </div>

    <!-- ==================== МОДАЛКА: ПОДРОБНЕЕ ==================== -->
    <div v-if="showDetailModal && selectedTask" class="modal" @click.self="showDetailModal = false">
        <div class="modal-content detail-modal">
            <button class="close-x" @click="showDetailModal = false">✕</button>

            <!-- Шапка -->
            <div class="detail-header">
                <div class="detail-type-badge">{{ selectedTask.work_type || 'Работа' }}</div>
                <h2>{{ selectedTask.title }}</h2>
                <span class="status-badge" :style="{ background: STATUS_STYLE[selectedTask.status]?.bg, color: STATUS_STYLE[selectedTask.status]?.color }">
                    {{ selectedTask.status }}
                </span>
            </div>

            <!-- Инфо -->
            <div class="detail-grid">
                <div class="dg-item"><span class="dg-label">Объект</span><span>{{ selectedTask.project_name || '—' }}</span></div>
                <div class="dg-item"><span class="dg-label">Этап</span><span>{{ selectedTask.stage || '—' }}</span></div>
                <div class="dg-item"><span class="dg-label">Ответственный</span><span class="bold">{{ selectedTask.responsible || '—' }}</span></div>
                <div class="dg-item"><span class="dg-label">Срок</span>
                    <span :class="{ 'text-red': isOverdue(selectedTask) }">
                        {{ formatDate(selectedTask.deadline) }}
                        <span v-if="isOverdue(selectedTask)"> ⚠️ Просрочено</span>
                    </span>
                </div>
                <div class="dg-item"><span class="dg-label">Приоритет</span>
                    <span :style="{ color: PRIORITY_COLOR[selectedTask.priority] }">{{ selectedTask.priority }}</span>
                </div>
            </div>

            <!-- Прогресс -->
            <div v-if="selectedTask.volume_plan" class="detail-progress">
                <div class="progress-labels">
                    <span>Объём работ: <b>{{ selectedTask.volume_fact || 0 }} / {{ selectedTask.volume_plan }} {{ selectedTask.volume_unit }}</b></span>
                    <span class="progress-pct" :style="{ color: progressColor(calcProgress(selectedTask)) }">{{ calcProgress(selectedTask) }}%</span>
                </div>
                <div class="progress-bar big">
                    <div class="progress-fill" :style="{ width: calcProgress(selectedTask) + '%', background: progressColor(calcProgress(selectedTask)) }" />
                </div>
            </div>

            <!-- Описание -->
            <div v-if="selectedTask.description" class="detail-section">
                <div class="ds-label">Технология выполнения</div>
                <div class="ds-text">{{ selectedTask.description }}</div>
            </div>

            <!-- Отчёт -->
            <div v-if="selectedTask.progress_report" class="detail-section">
                <div class="ds-label">Отчёт о выполнении</div>
                <div class="ds-text">{{ selectedTask.progress_report }}</div>
            </div>

            <!-- Смена статуса -->
            <div class="detail-section">
                <div class="ds-label">Изменить статус</div>
                <div class="status-buttons">
                    <button
                        v-for="s in STATUSES" :key="s"
                        class="status-pill"
                        :class="{ active: selectedTask.status === s }"
                        :style="selectedTask.status === s ? { background: STATUS_STYLE[s]?.bg, color: STATUS_STYLE[s]?.color, border: '2px solid ' + STATUS_STYLE[s]?.color } : {}"
                        @click="updateStatus(selectedTask, s)"
                    >{{ s }}</button>
                </div>
            </div>

            <!-- Фото -->
            <div class="detail-section">
                <div class="ds-label">Фотоотчёт ({{ getPhotos(selectedTask).length }} фото)</div>
                <div class="photos-grid">
                    <div v-for="ph in getPhotos(selectedTask)" :key="ph.id || ph.filename" class="photo-item">
                        <img :src="`${API_BASE}/uploads/${ph.filename || ph}`" class="photo-img" />
                        <button class="photo-del" @click="deletePhoto(selectedTask.id, ph.id)">✕</button>
                    </div>

                    <!-- Добавить фото -->
                    <label class="add-photo-btn">
                        <input type="file" multiple accept="image/*" style="display:none"
                            @change="e => { for(const f of e.target.files) uploadSinglePhoto(selectedTask.id, f) }" />
                        <span>📷<br>Добавить</span>
                    </label>
                </div>
            </div>

            <div class="modal-actions">
                <button class="btn-edit" @click="openEditModal(selectedTask); showDetailModal = false">✏️ Редактировать</button>
                <button class="btn-del" @click="deleteTask(selectedTask.id)">Удалить</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>

.tasks-page { padding: 40px; font-family: Arial, sans-serif; background: #f8fafc; min-height: 100vh; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 10px; color: white; font-size: 14px; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }

/* Top bar */
.top-bar { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
.top-bar h1 { margin: 0 0 4px; font-size: 28px; color: #1e293b; }
.subtitle { margin: 0; color: #94a3b8; font-size: 14px; }

.btn-add {
    background: #1e5fa8; color: white; border: none;
    padding: 12px 22px; border-radius: 10px;
    font-size: 14px; font-weight: 600; cursor: pointer;
    white-space: nowrap;
}
.btn-add:hover { background: #164f8f; }

/* Stats */
.stats-row { display: flex; gap: 14px; margin-bottom: 24px; flex-wrap: wrap; }
.stat-card {
    background: white; border-radius: 12px; padding: 16px 22px;
    text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    min-width: 100px; border-top: 3px solid #e2e8f0;
}
.stat-card.yellow { border-top-color: #f59e0b; }
.stat-card.blue   { border-top-color: #0ea5e9; }
.stat-card.green  { border-top-color: #22c55e; }
.stat-card.red    { border-top-color: #ef4444; }
.stat-val   { font-size: 28px; font-weight: 800; color: #1e293b; }
.stat-label { font-size: 12px; color: #94a3b8; margin-top: 2px; }

/* Filters */
.filters { display: flex; gap: 10px; margin-bottom: 24px; flex-wrap: wrap; }
.filter-input {
    flex: 1; min-width: 200px; padding: 11px 16px;
    border-radius: 10px; border: 1px solid #e2e8f0; font-size: 14px;
}
.filter-select {
    padding: 11px 16px; border-radius: 10px;
    border: 1px solid #e2e8f0; font-size: 14px;
    background: white; cursor: pointer;
}

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.skeleton-row {
    height: 120px; border-radius: 14px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%; animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.empty { text-align: center; padding: 60px; color: #94a3b8; }
.empty-icon { font-size: 56px; margin-bottom: 12px; }

/* Work cards */
.works-list { display: flex; flex-direction: column; gap: 14px; }

.work-card {
    background: white; border-radius: 16px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.06);
    display: flex; overflow: hidden;
    transition: box-shadow 0.2s;
}
.work-card:hover { box-shadow: 0 6px 24px rgba(0,0,0,0.1); }

.priority-stripe { width: 5px; flex-shrink: 0; }

.work-body { flex: 1; padding: 20px 24px; display: flex; flex-direction: column; gap: 10px; }

.work-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.work-title-block { display: flex; flex-direction: column; gap: 4px; }
.work-type-badge {
    font-size: 11px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.5px; color: #64748b; background: #f1f5f9;
    padding: 2px 8px; border-radius: 4px; display: inline-block;
}
.work-title { margin: 0; font-size: 16px; color: #1e293b; }

.status-badge { padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; white-space: nowrap; }

.work-meta { display: flex; gap: 16px; font-size: 13px; color: #64748b; flex-wrap: wrap; }
.text-red { color: #ef4444; font-weight: 600; }

/* Progress */
.progress-block { display: flex; flex-direction: column; gap: 5px; }
.progress-labels { display: flex; justify-content: space-between; font-size: 13px; color: #64748b; }
.progress-pct { font-weight: 700; }
.progress-bar { height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
.progress-bar.big { height: 12px; }
.progress-fill { height: 100%; border-radius: 999px; transition: width 0.5s; }

/* Photo preview */
.photo-preview { display: flex; gap: 8px; flex-wrap: wrap; }
.preview-thumb {
    width: 60px; height: 60px; object-fit: cover;
    border-radius: 8px; cursor: pointer;
    transition: transform 0.15s;
}
.preview-thumb:hover { transform: scale(1.05); }
.more-photos {
    width: 60px; height: 60px; border-radius: 8px;
    background: #f1f5f9; display: flex; align-items: center;
    justify-content: center; font-size: 13px; font-weight: 700;
    color: #64748b; cursor: pointer;
}

/* Work actions */
.work-actions { display: flex; gap: 8px; margin-top: 4px; }
button { cursor: pointer; transition: opacity 0.2s; border: none; font-size: 13px; }
button:hover { opacity: 0.85; }
.btn-detail { background: #1e5fa8; color: white; padding: 8px 16px; border-radius: 8px; }
.btn-edit   { background: #f59e0b; color: white; padding: 8px 16px; border-radius: 8px; }
.btn-del    { background: #fee2e2; color: #dc2626; padding: 8px 16px; border-radius: 8px; }
.btn-del:hover { background: #fecaca; opacity: 1; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 999;
}
.modal-content {
    background: white; width: 640px; max-height: 90vh; overflow-y: auto;
    padding: 36px; border-radius: 20px;
    display: flex; flex-direction: column; gap: 14px; position: relative;
}
.modal-content h2 { margin: 0; color: #1e293b; font-size: 18px; }

.detail-modal { width: 700px; }

.close-x {
    position: absolute; top: 16px; right: 16px;
    width: 30px; height: 30px; padding: 0;
    background: #f1f5f9; color: #64748b;
    border-radius: 50%; font-size: 14px; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
}

/* Detail */
.detail-header { display: flex; flex-direction: column; gap: 6px; padding-bottom: 16px; border-bottom: 1px solid #f1f5f9; }
.detail-type-badge {
    font-size: 11px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.5px; color: #64748b; background: #f1f5f9;
    padding: 3px 10px; border-radius: 4px; display: inline-block; align-self: flex-start;
}
.detail-header h2 { margin: 0; font-size: 20px; }

.detail-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
.dg-item { display: flex; flex-direction: column; gap: 3px; }
.dg-label { font-size: 12px; color: #94a3b8; }
.bold { font-weight: 700; }

.detail-progress { display: flex; flex-direction: column; gap: 6px; }

.detail-section { display: flex; flex-direction: column; gap: 8px; }
.ds-label { font-size: 13px; font-weight: 700; color: #64748b; }
.ds-text { font-size: 14px; color: #1e293b; background: #f8fafc; border-radius: 10px; padding: 12px; line-height: 1.6; }

/* Status buttons */
.status-buttons { display: flex; gap: 6px; flex-wrap: wrap; }
.status-pill {
    padding: 6px 14px; border: 2px solid #e2e8f0;
    border-radius: 20px; background: white; color: #64748b;
    font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s;
}
.status-pill:hover { border-color: #1e5fa8; color: #1e5fa8; opacity: 1; }

/* Photos grid */
.photos-grid { display: flex; flex-wrap: wrap; gap: 10px; }
.photo-item { position: relative; }
.photo-img { width: 100px; height: 100px; object-fit: cover; border-radius: 10px; }
.photo-del {
    position: absolute; top: 4px; right: 4px;
    width: 22px; height: 22px; padding: 0;
    background: rgba(0,0,0,0.6); color: white;
    border-radius: 50%; font-size: 11px; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
}
.photo-del:hover { background: #ef4444; opacity: 1; }

.add-photo-btn {
    width: 100px; height: 100px; border-radius: 10px;
    border: 2px dashed #cbd5e1; display: flex;
    align-items: center; justify-content: center;
    cursor: pointer; color: #94a3b8; font-size: 12px;
    text-align: center; transition: border-color 0.2s;
}
.add-photo-btn:hover { border-color: #1e5fa8; color: #1e5fa8; }

/* Form */
.form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.form-row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field label { font-size: 13px; font-weight: 500; color: #64748b; }
input, select, textarea {
    padding: 11px 14px; border-radius: 10px;
    border: 1px solid #e2e8f0; font-size: 14px;
    font-family: inherit; background: white;
}
textarea { min-height: 80px; resize: vertical; }
input.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; }
.file-input { padding: 8px; }
.file-list { font-size: 13px; color: #64748b; }
.modal-actions { display: flex; gap: 10px; margin-top: 6px; }
.cancel { background: #64748b; color: white; padding: 11px 20px; border-radius: 10px; }

</style>