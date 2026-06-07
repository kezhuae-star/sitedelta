<script setup>
import { ref, computed, onMounted } from 'vue'
import { printDocument } from '../utils/printDocument.js'
import { API_BASE } from '@/utils/config.js'
import EmployeePicker from '@/components/EmployeePicker.vue'

const activeTab  = ref('permits')
const projects   = ref([])
const employees  = ref([])
const toasts     = ref([])

// ==================== НАРЯДЫ-ДОПУСКИ ====================
const permits = ref([])
const loadingPermits = ref(true)
const showPermitModal = ref(false)
const selectedPermit = ref(null)
const permitForm = ref({
    number: '', type: 'Земляные работы', project_id: null,
    work_description: '', location: '', start_date: '', end_date: '',
    responsible: '', workers: '', safety_measures: '', status: 'Оформлен'
})
const permitErrors = ref({})

const PERMIT_TYPES = ['Земляные работы', 'Огневые работы', 'Работы на высоте', 'Вскрытие грунта', 'Электромонтажные работы', 'Прочие опасные работы']
const PERMIT_STATUSES = ['Оформлен', 'Действует', 'Закрыт', 'Аннулирован']
const PERMIT_STATUS_STYLE = {
    'Оформлен':   { bg: '#e0f2fe', color: '#0369a1' },
    'Действует':  { bg: '#dcfce7', color: '#16a34a' },
    'Закрыт':     { bg: '#f1f5f9', color: '#64748b' },
    'Аннулирован':{ bg: '#fee2e2', color: '#dc2626' },
}

// ==================== ИНСТРУКТАЖИ ====================
const briefings = ref([])
const loadingBriefings = ref(true)
const showBriefingModal = ref(false)
const briefingForm = ref({
    type: 'Вводный', employee: '', position: '',
    project_id: null, instructor: '', date: '',
    topic: '', result: 'Прошёл', notes: ''
})
const briefingErrors = ref({})

const BRIEFING_TYPES = ['Вводный', 'Первичный на рабочем месте', 'Повторный', 'Внеплановый', 'Целевой']
const BRIEFING_RESULTS = ['Прошёл', 'Не прошёл', 'Допущен с замечаниями']

// ==================== ВХОДНОЙ КОНТРОЛЬ ====================
const inputControl = ref([])
const loadingControl = ref(true)
const showControlModal = ref(false)
const controlForm = ref({
    material_name: '', supplier: '', quantity: '', unit: 'т',
    delivery_date: '', project_id: null, certificate_number: '',
    inspector: '', result: 'Принят', defects: '', notes: ''
})
const controlErrors = ref({})

const CONTROL_RESULTS = ['Принят', 'Принят частично', 'Отклонён', 'На экспертизу']
const CONTROL_RESULT_STYLE = {
    'Принят':           { bg: '#dcfce7', color: '#16a34a' },
    'Принят частично':  { bg: '#fef9c3', color: '#ca8a04' },
    'Отклонён':         { bg: '#fee2e2', color: '#dc2626' },
    'На экспертизу':    { bg: '#ede9fe', color: '#7c3aed' },
}

// ==================== АКТЫ СКРЫТЫХ РАБОТ ====================
const hiddenWorks = ref([])
const loadingHidden = ref(true)
const showHiddenModal = ref(false)
const hiddenForm = ref({
    number: '', project_id: null, work_type: '',
    work_description: '', location: '', executor: '',
    customer_rep: '', technical_supervisor: '',
    start_date: '', end_date: '', sign_date: '',
    materials_used: '', notes: '', status: 'Составлен'
})
const hiddenErrors = ref({})

const HIDDEN_STATUSES = ['Составлен', 'Подписан', 'Утверждён']
const HIDDEN_STATUS_STYLE = {
    'Составлен': { bg: '#fef9c3', color: '#ca8a04' },
    'Подписан':  { bg: '#e0f2fe', color: '#0369a1' },
    'Утверждён': { bg: '#dcfce7', color: '#16a34a' },
}

// --- Helpers ---
function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

async function fetchJSON(url, options = {}) {
    const res = await fetch(url, {
        ...options,
        headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json', ...options.headers }
    })
    if (!res.ok) throw new Error(`Ошибка ${res.status}`)
    return res.json()
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

function badgeStyle(map, key) {
    const s = map[key] || { bg: '#f1f5f9', color: '#64748b' }
    return { background: s.bg, color: s.color }
}

function isExpired(date) {
    if (!date) return false
    return new Date(date) < new Date()
}

// ==================== ЗАГРУЗКА ====================
async function loadProjects() {
    const res = await fetch(`${API_BASE}/api/projects`, { headers: { Authorization: `Bearer ${getToken()}` } })
    projects.value = await res.json()
}

async function loadEmployees() {
    try {
        const res = await fetch(`${API_BASE}/api/employees`, { headers: { Authorization: `Bearer ${getToken()}` } })
        employees.value = await res.json()
    } catch { /* не критично — пикер всё равно работает */ }
}

function onEmployeeAdded(emp) {
    if (!employees.value.find(e => e.id === emp.id)) {
        employees.value = [...employees.value, emp].sort((a, b) => a.full_name.localeCompare(b.full_name))
    }
}

async function loadPermits() {
    loadingPermits.value = true
    try { permits.value = await fetchJSON(`${API_BASE}/api/permits`) }
    catch { showToast('Ошибка загрузки нарядов', 'error') }
    finally { loadingPermits.value = false }
}

async function loadBriefings() {
    loadingBriefings.value = true
    try { briefings.value = await fetchJSON(`${API_BASE}/api/briefings`) }
    catch { showToast('Ошибка загрузки инструктажей', 'error') }
    finally { loadingBriefings.value = false }
}

async function loadInputControl() {
    loadingControl.value = true
    try { inputControl.value = await fetchJSON(`${API_BASE}/api/input-control`) }
    catch { showToast('Ошибка загрузки контроля', 'error') }
    finally { loadingControl.value = false }
}

async function loadHiddenWorks() {
    loadingHidden.value = true
    try { hiddenWorks.value = await fetchJSON(`${API_BASE}/api/hidden-works`) }
    catch { showToast('Ошибка загрузки актов', 'error') }
    finally { loadingHidden.value = false }
}

// ==================== НАРЯДЫ CRUD ====================
function validatePermit() {
    const e = {}
    if (!permitForm.value.number.trim()) e.number = 'Введите номер'
    if (!permitForm.value.project_id) e.project_id = 'Выберите объект'
    if (!permitForm.value.responsible.trim()) e.responsible = 'Укажите ответственного'
    if (!permitForm.value.start_date) e.start_date = 'Укажите дату начала'
    permitErrors.value = e
    return !Object.keys(e).length
}

async function savePermit() {
    if (!validatePermit()) return
    try {
        const url = selectedPermit.value ? `${API_BASE}/api/permits/${selectedPermit.value.id}` : `${API_BASE}/api/permits`
        const method = selectedPermit.value ? 'PUT' : 'POST'
        await fetchJSON(url, { method, body: JSON.stringify(permitForm.value) })
        showToast(selectedPermit.value ? 'Наряд обновлён' : 'Наряд оформлен')
        closePermitModal()
        loadPermits()
    } catch { showToast('Ошибка сохранения', 'error') }
}

async function deletePermit(id) {
    if (!confirm('Удалить наряд-допуск?')) return
    try {
        await fetchJSON(`${API_BASE}/api/permits/${id}`, { method: 'DELETE' })
        showToast('Наряд удалён')
        permits.value = permits.value.filter(p => p.id !== id)
    } catch { showToast('Ошибка удаления', 'error') }
}

function openEditPermit(permit) {
    selectedPermit.value = permit
    permitForm.value = {
        number: permit.number, type: permit.type, project_id: permit.project_id,
        work_description: permit.work_description, location: permit.location,
        start_date: permit.start_date?.split('T')[0] || '',
        end_date: permit.end_date?.split('T')[0] || '',
        responsible: permit.responsible, workers: permit.workers,
        safety_measures: permit.safety_measures, status: permit.status
    }
    showPermitModal.value = true
}

function closePermitModal() {
    showPermitModal.value = false
    selectedPermit.value = null
    permitForm.value = {
        number: '', type: 'Земляные работы', project_id: null,
        work_description: '', location: '', start_date: '', end_date: '',
        responsible: '', workers: '', safety_measures: '', status: 'Оформлен'
    }
    permitErrors.value = {}
}

// ==================== ИНСТРУКТАЖИ CRUD ====================
function validateBriefing() {
    const e = {}
    if (!briefingForm.value.employee.trim()) e.employee = 'Укажите сотрудника'
    if (!briefingForm.value.instructor.trim()) e.instructor = 'Укажите инструктора'
    if (!briefingForm.value.date) e.date = 'Укажите дату'
    briefingErrors.value = e
    return !Object.keys(e).length
}

async function saveBriefing() {
    if (!validateBriefing()) return
    try {
        await fetchJSON(`${API_BASE}/api/briefings`, { method: 'POST', body: JSON.stringify(briefingForm.value) })
        showToast('Инструктаж зарегистрирован')
        showBriefingModal.value = false
        briefingForm.value = { type: 'Вводный', employee: '', position: '', project_id: null, instructor: '', date: '', topic: '', result: 'Прошёл', notes: '' }
        briefingErrors.value = {}
        loadBriefings()
    } catch { showToast('Ошибка сохранения', 'error') }
}

async function deleteBriefing(id) {
    if (!confirm('Удалить запись об инструктаже?')) return
    try {
        await fetchJSON(`${API_BASE}/api/briefings/${id}`, { method: 'DELETE' })
        briefings.value = briefings.value.filter(b => b.id !== id)
        showToast('Запись удалена')
    } catch { showToast('Ошибка удаления', 'error') }
}

// ==================== КОНТРОЛЬ CRUD ====================
function validateControl() {
    const e = {}
    if (!controlForm.value.material_name.trim()) e.material_name = 'Укажите материал'
    if (!controlForm.value.supplier.trim()) e.supplier = 'Укажите поставщика'
    if (!controlForm.value.delivery_date) e.delivery_date = 'Укажите дату'
    if (!controlForm.value.inspector.trim()) e.inspector = 'Укажите проверяющего'
    controlErrors.value = e
    return !Object.keys(e).length
}

async function saveControl() {
    if (!validateControl()) return
    try {
        await fetchJSON(`${API_BASE}/api/input-control`, { method: 'POST', body: JSON.stringify(controlForm.value) })
        showToast('Запись добавлена')
        showControlModal.value = false
        controlForm.value = { material_name: '', supplier: '', quantity: '', unit: 'т', delivery_date: '', project_id: null, certificate_number: '', inspector: '', result: 'Принят', defects: '', notes: '' }
        controlErrors.value = {}
        loadInputControl()
    } catch { showToast('Ошибка сохранения', 'error') }
}

async function deleteControl(id) {
    if (!confirm('Удалить запись?')) return
    try {
        await fetchJSON(`${API_BASE}/api/input-control/${id}`, { method: 'DELETE' })
        inputControl.value = inputControl.value.filter(c => c.id !== id)
        showToast('Запись удалена')
    } catch { showToast('Ошибка удаления', 'error') }
}

// ==================== АКТЫ CRUD ====================
function validateHidden() {
    const e = {}
    if (!hiddenForm.value.number.trim()) e.number = 'Введите номер акта'
    if (!hiddenForm.value.project_id) e.project_id = 'Выберите объект'
    if (!hiddenForm.value.work_type.trim()) e.work_type = 'Укажите вид работ'
    if (!hiddenForm.value.executor.trim()) e.executor = 'Укажите исполнителя'
    hiddenErrors.value = e
    return !Object.keys(e).length
}

async function saveHidden() {
    if (!validateHidden()) return
    try {
        await fetchJSON(`${API_BASE}/api/hidden-works`, { method: 'POST', body: JSON.stringify(hiddenForm.value) })
        showToast('Акт сохранён')
        showHiddenModal.value = false
        hiddenForm.value = { number: '', project_id: null, work_type: '', work_description: '', location: '', executor: '', customer_rep: '', technical_supervisor: '', start_date: '', end_date: '', sign_date: '', materials_used: '', notes: '', status: 'Составлен' }
        hiddenErrors.value = {}
        loadHiddenWorks()
    } catch { showToast('Ошибка сохранения', 'error') }
}

async function deleteHidden(id) {
    if (!confirm('Удалить акт?')) return
    try {
        await fetchJSON(`${API_BASE}/api/hidden-works/${id}`, { method: 'DELETE' })
        hiddenWorks.value = hiddenWorks.value.filter(h => h.id !== id)
        showToast('Акт удалён')
    } catch { showToast('Ошибка удаления', 'error') }
}

async function updateHiddenStatus(item, status) {
    try {
        await fetchJSON(`${API_BASE}/api/hidden-works/${item.id}`, { method: 'PUT', body: JSON.stringify({ ...item, status }) })
        item.status = status
        showToast('Статус обновлён')
    } catch { showToast('Ошибка', 'error') }
}

const TABS = [
    { key: 'permits',   label: '📋 Наряды-допуски',      count: () => permits.value.length },
    { key: 'briefings', label: '🦺 Инструктажи ОТ',       count: () => briefings.value.length },
    { key: 'control',   label: '🔍 Входной контроль',      count: () => inputControl.value.length },
    { key: 'hidden',    label: '📝 Акты скрытых работ',    count: () => hiddenWorks.value.length },
]

onMounted(() => {
    loadProjects()
    loadEmployees()
    loadPermits()
    loadBriefings()
    loadInputControl()
    loadHiddenWorks()
})
</script>

<template>
<div class="construction-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <div class="page-header">
        <div>
            <h1>Строительная документация</h1>
            <p class="subtitle">Наряды-допуски · Охрана труда · Входной контроль · Акты скрытых работ</p>
        </div>
    </div>

    <!-- Табы -->
    <div class="tabs">
        <button
            v-for="tab in TABS" :key="tab.key"
            class="tab-btn" :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
        >
            {{ tab.label }}
            <span class="tab-count">{{ tab.count() }}</span>
        </button>
    </div>

    <!-- ==================== НАРЯДЫ-ДОПУСКИ ==================== -->
    <div v-if="activeTab === 'permits'" class="section">
        <div class="section-header">
            <h2>Наряды-допуски на производство работ</h2>
            <button @click="showPermitModal = true">+ Оформить наряд</button>
        </div>

        <div v-if="loadingPermits" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!permits.length" class="empty">
            <div class="empty-icon">📋</div>
            <p>Нарядов-допусков нет</p>
        </div>

        <div v-else class="permits-list">
            <div v-for="p in permits" :key="p.id" class="permit-card">
                <div class="permit-top">
                    <div class="permit-num">Наряд № {{ p.number }}</div>
                    <span class="badge" :style="badgeStyle(PERMIT_STATUS_STYLE, p.status)">{{ p.status }}</span>
                </div>

                <div class="permit-type">{{ p.type }}</div>

                <div class="permit-grid">
                    <div class="pg-item"><span class="pg-label">Объект</span><span>{{ p.project_name || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Место работ</span><span>{{ p.location || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Ответственный</span><span class="bold">{{ p.responsible }}</span></div>
                    <div class="pg-item"><span class="pg-label">Состав бригады</span><span>{{ p.workers || '—' }}</span></div>
                    <div class="pg-item">
                        <span class="pg-label">Срок действия</span>
                        <span :class="{ 'text-red': isExpired(p.end_date) && p.status === 'Действует' }">
                            {{ formatDate(p.start_date) }} — {{ formatDate(p.end_date) }}
                            <span v-if="isExpired(p.end_date) && p.status === 'Действует'"> ⚠️ Истёк</span>
                        </span>
                    </div>
                </div>

                <div v-if="p.safety_measures" class="safety-block">
                    <span class="safety-label">⚠️ Меры безопасности:</span>
                    {{ p.safety_measures }}
                </div>

                <!-- Смена статуса -->
                <div class="status-row">
                    <button
                        v-for="s in PERMIT_STATUSES" :key="s"
                        class="status-btn" :class="{ active: p.status === s }"
                        @click="fetchJSON(`${API_BASE}/api/permits/${p.id}`, { method: 'PUT', body: JSON.stringify({...p, status: s}) }).then(() => { p.status = s; showToast('Статус обновлён') })"
                    >{{ s }}</button>
                </div>

                <div class="card-actions">
                    <button class="print-btn" @click="printDocument('permit', p)">🖨️ Распечатать</button>
                    <button class="edit-btn" @click="openEditPermit(p)">✏️ Редактировать</button>
                    <button class="del-btn" @click="deletePermit(p.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== ИНСТРУКТАЖИ ==================== -->
    <div v-if="activeTab === 'briefings'" class="section">
        <div class="section-header">
            <h2>Журнал инструктажей по охране труда</h2>
            <button @click="showBriefingModal = true">+ Зарегистрировать</button>
        </div>

        <div v-if="loadingBriefings" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!briefings.length" class="empty">
            <div class="empty-icon">🦺</div>
            <p>Инструктажей нет</p>
        </div>

        <div v-else class="briefings-table">
            <div class="bt-header">
                <span>Дата</span>
                <span>Вид инструктажа</span>
                <span>Сотрудник / Должность</span>
                <span>Инструктор</span>
                <span>Объект</span>
                <span>Результат</span>
                <span></span>
            </div>
            <div v-for="b in briefings" :key="b.id" class="bt-row">
                <span class="bt-date">{{ formatDate(b.date) }}</span>
                <span class="bt-type">{{ b.type }}</span>
                <div>
                    <div class="bold">{{ b.employee }}</div>
                    <div class="text-gray">{{ b.position || '—' }}</div>
                </div>
                <span>{{ b.instructor }}</span>
                <span>{{ b.project_name || '—' }}</span>
                <span
                    class="badge"
                    :style="b.result === 'Прошёл' ? { background: '#dcfce7', color: '#16a34a' } : b.result === 'Не прошёл' ? { background: '#fee2e2', color: '#dc2626' } : { background: '#fef9c3', color: '#ca8a04' }"
                >{{ b.result }}</span>
                <div style="display:flex;gap:4px">
                    <button class="print-btn-sm" @click="printDocument('briefing', b)" title="Печать">🖨️</button>
                    <button class="del-btn-sm" @click="deleteBriefing(b.id)">✕</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== ВХОДНОЙ КОНТРОЛЬ ==================== -->
    <div v-if="activeTab === 'control'" class="section">
        <div class="section-header">
            <h2>Журнал входного контроля материалов</h2>
            <button @click="showControlModal = true">+ Добавить запись</button>
        </div>

        <div v-if="loadingControl" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!inputControl.length" class="empty">
            <div class="empty-icon">🔍</div>
            <p>Записей нет</p>
        </div>

        <div v-else class="control-list">
            <div v-for="c in inputControl" :key="c.id" class="control-card">
                <div class="control-top">
                    <div>
                        <div class="control-name">{{ c.material_name }}</div>
                        <div class="text-gray">{{ c.supplier }}</div>
                    </div>
                    <span class="badge" :style="badgeStyle(CONTROL_RESULT_STYLE, c.result)">{{ c.result }}</span>
                </div>
                <div class="control-grid">
                    <div class="pg-item"><span class="pg-label">Дата поставки</span><span>{{ formatDate(c.delivery_date) }}</span></div>
                    <div class="pg-item"><span class="pg-label">Количество</span><span class="bold">{{ c.quantity }} {{ c.unit }}</span></div>
                    <div class="pg-item"><span class="pg-label">Сертификат №</span><span>{{ c.certificate_number || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Проверил</span><span class="bold">{{ c.inspector }}</span></div>
                    <div class="pg-item"><span class="pg-label">Объект</span><span>{{ c.project_name || '—' }}</span></div>
                </div>
                <div v-if="c.defects" class="defect-block">
                    <span class="text-red">⚠️ Замечания:</span> {{ c.defects }}
                </div>
                <div v-if="c.notes" class="notes-block">{{ c.notes }}</div>
                <div class="card-actions">
                    <button class="print-btn" @click="printDocument('control', c)">🖨️ Распечатать</button>
                    <button class="del-btn" @click="deleteControl(c.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== АКТЫ СКРЫТЫХ РАБОТ ==================== -->
    <div v-if="activeTab === 'hidden'" class="section">
        <div class="section-header">
            <h2>Акты освидетельствования скрытых работ</h2>
            <button @click="showHiddenModal = true">+ Составить акт</button>
        </div>

        <div v-if="loadingHidden" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!hiddenWorks.length" class="empty">
            <div class="empty-icon">📝</div>
            <p>Актов нет</p>
        </div>

        <div v-else class="hidden-list">
            <div v-for="h in hiddenWorks" :key="h.id" class="hidden-card">
                <div class="hidden-top">
                    <div>
                        <div class="hidden-num">Акт № {{ h.number }}</div>
                        <div class="hidden-type">{{ h.work_type }}</div>
                    </div>
                    <span class="badge" :style="badgeStyle(HIDDEN_STATUS_STYLE, h.status)">{{ h.status }}</span>
                </div>

                <div class="hidden-grid">
                    <div class="pg-item"><span class="pg-label">Объект</span><span>{{ h.project_name || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Место работ</span><span>{{ h.location || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Исполнитель</span><span class="bold">{{ h.executor }}</span></div>
                    <div class="pg-item"><span class="pg-label">Представитель заказчика</span><span>{{ h.customer_rep || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Технадзор</span><span>{{ h.technical_supervisor || '—' }}</span></div>
                    <div class="pg-item"><span class="pg-label">Период работ</span><span>{{ formatDate(h.start_date) }} — {{ formatDate(h.end_date) }}</span></div>
                    <div class="pg-item"><span class="pg-label">Дата подписания</span><span class="bold">{{ formatDate(h.sign_date) }}</span></div>
                </div>

                <div v-if="h.work_description" class="desc-block">
                    <span class="pg-label">Описание работ:</span> {{ h.work_description }}
                </div>
                <div v-if="h.materials_used" class="desc-block">
                    <span class="pg-label">Применённые материалы:</span> {{ h.materials_used }}
                </div>

                <div class="status-row">
                    <button
                        v-for="s in HIDDEN_STATUSES" :key="s"
                        class="status-btn" :class="{ active: h.status === s }"
                        @click="updateHiddenStatus(h, s)"
                    >{{ s }}</button>
                </div>

                <div class="card-actions">
                    <button class="print-btn" @click="printDocument('hidden', h)">🖨️ Распечатать</button>
                    <button class="del-btn" @click="deleteHidden(h.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== МОДАЛКИ ==================== -->

    <!-- Наряд-допуск -->
    <div v-if="showPermitModal" class="modal" @click.self="closePermitModal">
        <div class="modal-content">
            <h2>{{ selectedPermit ? 'Редактирование наряда' : 'Оформление наряда-допуска' }}</h2>

            <div class="form-row-2">
                <div class="field">
                    <label>Номер наряда *</label>
                    <input v-model="permitForm.number" placeholder="НД-2026-001" :class="{ error: permitErrors.number }" />
                    <span v-if="permitErrors.number" class="field-error">{{ permitErrors.number }}</span>
                </div>
                <div class="field">
                    <label>Вид работ</label>
                    <select v-model="permitForm.type">
                        <option v-for="t in PERMIT_TYPES" :key="t">{{ t }}</option>
                    </select>
                </div>
            </div>

            <div class="field">
                <label>Объект *</label>
                <select v-model="permitForm.project_id" :class="{ error: permitErrors.project_id }">
                    <option :value="null">Выберите объект...</option>
                    <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
                <span v-if="permitErrors.project_id" class="field-error">{{ permitErrors.project_id }}</span>
            </div>

            <div class="field">
                <label>Место производства работ</label>
                <input v-model="permitForm.location" placeholder="Котлован, ось А-Б" />
            </div>

            <div class="field">
                <label>Описание работ</label>
                <textarea v-model="permitForm.work_description" placeholder="Описание выполняемых работ..." />
            </div>

            <div class="field">
                <label>Ответственный за производство работ *</label>
                <EmployeePicker
                    v-model="permitForm.responsible"
                    :employees="employees"
                    :has-error="!!permitErrors.responsible"
                    placeholder="Выберите или введите ФИО"
                    @employee-added="onEmployeeAdded"
                />
                <span v-if="permitErrors.responsible" class="field-error">{{ permitErrors.responsible }}</span>
            </div>

            <div class="field">
                <label>Состав бригады</label>
                <textarea v-model="permitForm.workers" placeholder="ФИО работников через запятую" />
            </div>

            <div class="field">
                <label>Меры безопасности</label>
                <textarea v-model="permitForm.safety_measures" placeholder="Перечень обязательных мер безопасности..." />
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Дата начала *</label>
                    <input v-model="permitForm.start_date" type="date" :class="{ error: permitErrors.start_date }" />
                    <span v-if="permitErrors.start_date" class="field-error">{{ permitErrors.start_date }}</span>
                </div>
                <div class="field">
                    <label>Дата окончания</label>
                    <input v-model="permitForm.end_date" type="date" />
                </div>
            </div>

            <div class="field">
                <label>Статус</label>
                <select v-model="permitForm.status">
                    <option v-for="s in PERMIT_STATUSES" :key="s">{{ s }}</option>
                </select>
            </div>

            <div class="modal-actions">
                <button @click="savePermit">{{ selectedPermit ? 'Сохранить' : 'Оформить' }}</button>
                <button class="cancel" @click="closePermitModal">Отмена</button>
            </div>
        </div>
    </div>

    <!-- Инструктаж -->
    <div v-if="showBriefingModal" class="modal" @click.self="showBriefingModal = false">
        <div class="modal-content">
            <h2>Регистрация инструктажа по ОТ</h2>

            <div class="form-row-2">
                <div class="field">
                    <label>Вид инструктажа</label>
                    <select v-model="briefingForm.type">
                        <option v-for="t in BRIEFING_TYPES" :key="t">{{ t }}</option>
                    </select>
                </div>
                <div class="field">
                    <label>Дата проведения *</label>
                    <input v-model="briefingForm.date" type="date" :class="{ error: briefingErrors.date }" />
                    <span v-if="briefingErrors.date" class="field-error">{{ briefingErrors.date }}</span>
                </div>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Сотрудник *</label>
                    <EmployeePicker
                        v-model="briefingForm.employee"
                        :employees="employees"
                        :has-error="!!briefingErrors.employee"
                        placeholder="Выберите или введите ФИО"
                        @employee-added="onEmployeeAdded"
                    />
                    <span v-if="briefingErrors.employee" class="field-error">{{ briefingErrors.employee }}</span>
                </div>
                <div class="field">
                    <label>Должность</label>
                    <input v-model="briefingForm.position" placeholder="Должность" />
                </div>
            </div>

            <div class="field">
                <label>Инструктор *</label>
                <EmployeePicker
                    v-model="briefingForm.instructor"
                    :employees="employees"
                    :has-error="!!briefingErrors.instructor"
                    placeholder="Выберите или введите ФИО инструктора"
                    @employee-added="onEmployeeAdded"
                />
                <span v-if="briefingErrors.instructor" class="field-error">{{ briefingErrors.instructor }}</span>
            </div>

            <div class="field">
                <label>Тема инструктажа</label>
                <input v-model="briefingForm.topic" placeholder="Тема / раздел программы" />
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Объект</label>
                    <select v-model="briefingForm.project_id">
                        <option :value="null">Без объекта</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                </div>
                <div class="field">
                    <label>Результат</label>
                    <select v-model="briefingForm.result">
                        <option v-for="r in BRIEFING_RESULTS" :key="r">{{ r }}</option>
                    </select>
                </div>
            </div>

            <div class="field">
                <label>Примечания</label>
                <textarea v-model="briefingForm.notes" placeholder="Дополнительные сведения..." />
            </div>

            <div class="modal-actions">
                <button @click="saveBriefing">Зарегистрировать</button>
                <button class="cancel" @click="showBriefingModal = false">Отмена</button>
            </div>
        </div>
    </div>

    <!-- Входной контроль -->
    <div v-if="showControlModal" class="modal" @click.self="showControlModal = false">
        <div class="modal-content">
            <h2>Входной контроль материала</h2>

            <div class="form-row-2">
                <div class="field">
                    <label>Наименование материала *</label>
                    <input v-model="controlForm.material_name" placeholder="Цемент М400" :class="{ error: controlErrors.material_name }" />
                    <span v-if="controlErrors.material_name" class="field-error">{{ controlErrors.material_name }}</span>
                </div>
                <div class="field">
                    <label>Поставщик *</label>
                    <input v-model="controlForm.supplier" placeholder="ООО Поставщик" :class="{ error: controlErrors.supplier }" />
                    <span v-if="controlErrors.supplier" class="field-error">{{ controlErrors.supplier }}</span>
                </div>
            </div>

            <div class="form-row-3">
                <div class="field">
                    <label>Количество</label>
                    <input v-model="controlForm.quantity" type="number" placeholder="0" />
                </div>
                <div class="field">
                    <label>Ед. изм.</label>
                    <select v-model="controlForm.unit">
                        <option>т</option><option>шт</option><option>м³</option><option>м</option><option>кг</option>
                    </select>
                </div>
                <div class="field">
                    <label>Дата поставки *</label>
                    <input v-model="controlForm.delivery_date" type="date" :class="{ error: controlErrors.delivery_date }" />
                    <span v-if="controlErrors.delivery_date" class="field-error">{{ controlErrors.delivery_date }}</span>
                </div>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>№ сертификата / паспорта</label>
                    <input v-model="controlForm.certificate_number" placeholder="ГОСТ 10178-85" />
                </div>
                <div class="field">
                    <label>Проверил *</label>
                    <EmployeePicker
                        v-model="controlForm.inspector"
                        :employees="employees"
                        :has-error="!!controlErrors.inspector"
                        placeholder="Выберите или введите ФИО"
                        @employee-added="onEmployeeAdded"
                    />
                    <span v-if="controlErrors.inspector" class="field-error">{{ controlErrors.inspector }}</span>
                </div>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Объект</label>
                    <select v-model="controlForm.project_id">
                        <option :value="null">Без объекта</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                </div>
                <div class="field">
                    <label>Результат проверки</label>
                    <select v-model="controlForm.result">
                        <option v-for="r in CONTROL_RESULTS" :key="r">{{ r }}</option>
                    </select>
                </div>
            </div>

            <div class="field">
                <label>Выявленные дефекты / замечания</label>
                <textarea v-model="controlForm.defects" placeholder="Описание дефектов (если есть)" />
            </div>

            <div class="modal-actions">
                <button @click="saveControl">Добавить запись</button>
                <button class="cancel" @click="showControlModal = false">Отмена</button>
            </div>
        </div>
    </div>

    <!-- Акт скрытых работ -->
    <div v-if="showHiddenModal" class="modal" @click.self="showHiddenModal = false">
        <div class="modal-content">
            <h2>Акт освидетельствования скрытых работ</h2>

            <div class="form-row-2">
                <div class="field">
                    <label>Номер акта *</label>
                    <input v-model="hiddenForm.number" placeholder="АСР-001" :class="{ error: hiddenErrors.number }" />
                    <span v-if="hiddenErrors.number" class="field-error">{{ hiddenErrors.number }}</span>
                </div>
                <div class="field">
                    <label>Объект *</label>
                    <select v-model="hiddenForm.project_id" :class="{ error: hiddenErrors.project_id }">
                        <option :value="null">Выберите объект...</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                    <span v-if="hiddenErrors.project_id" class="field-error">{{ hiddenErrors.project_id }}</span>
                </div>
            </div>

            <div class="field">
                <label>Вид скрытых работ *</label>
                <input v-model="hiddenForm.work_type" placeholder="Армирование фундамента, гидроизоляция..." :class="{ error: hiddenErrors.work_type }" />
                <span v-if="hiddenErrors.work_type" class="field-error">{{ hiddenErrors.work_type }}</span>
            </div>

            <div class="field">
                <label>Место производства работ</label>
                <input v-model="hiddenForm.location" placeholder="Ось А-Б, отм. -2.400" />
            </div>

            <div class="field">
                <label>Описание выполненных работ</label>
                <textarea v-model="hiddenForm.work_description" placeholder="Подробное описание..." />
            </div>

            <div class="field">
                <label>Исполнитель работ *</label>
                <input v-model="hiddenForm.executor" placeholder="ФИО, должность" :class="{ error: hiddenErrors.executor }" />
                <span v-if="hiddenErrors.executor" class="field-error">{{ hiddenErrors.executor }}</span>
            </div>

            <div class="form-row-2">
                <div class="field">
                    <label>Представитель заказчика</label>
                    <input v-model="hiddenForm.customer_rep" placeholder="ФИО" />
                </div>
                <div class="field">
                    <label>Технический надзор</label>
                    <input v-model="hiddenForm.technical_supervisor" placeholder="ФИО" />
                </div>
            </div>

            <div class="form-row-3">
                <div class="field">
                    <label>Начало работ</label>
                    <input v-model="hiddenForm.start_date" type="date" />
                </div>
                <div class="field">
                    <label>Окончание работ</label>
                    <input v-model="hiddenForm.end_date" type="date" />
                </div>
                <div class="field">
                    <label>Дата подписания</label>
                    <input v-model="hiddenForm.sign_date" type="date" />
                </div>
            </div>

            <div class="field">
                <label>Применённые материалы</label>
                <textarea v-model="hiddenForm.materials_used" placeholder="Перечень материалов с указанием ГОСТ..." />
            </div>

            <div class="field">
                <label>Статус</label>
                <select v-model="hiddenForm.status">
                    <option v-for="s in HIDDEN_STATUSES" :key="s">{{ s }}</option>
                </select>
            </div>

            <div class="modal-actions">
                <button @click="saveHidden">Сохранить акт</button>
                <button class="cancel" @click="showHiddenModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>

.construction-page { padding: 40px; font-family: Arial, sans-serif; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 12px; color: white; font-size: 14px; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }

/* Header */
.page-header { margin-bottom: 28px; }
.page-header h1 { margin: 0 0 4px; font-size: 30px; color: #1e293b; }
.subtitle { margin: 0; color: #94a3b8; font-size: 14px; }

/* Tabs */
.tabs { display: flex; gap: 8px; margin-bottom: 24px; flex-wrap: wrap; }
.tab-btn {
    padding: 11px 20px; border: 2px solid #e2e8f0;
    border-radius: 12px; background: white; color: #64748b;
    cursor: pointer; font-size: 14px; font-weight: 600;
    display: flex; align-items: center; gap: 8px; transition: all 0.2s;
}
.tab-btn:hover { border-color: #1e5fa8; color: #1e5fa8; opacity: 1; }
.tab-btn.active { background: #1e5fa8; color: white; border-color: #1e5fa8; }
.tab-count {
    background: rgba(255,255,255,0.25); padding: 1px 8px;
    border-radius: 20px; font-size: 12px;
}
.tab-btn:not(.active) .tab-count { background: #f1f5f9; color: '#64748b'; }

/* Section */
.section { background: white; border-radius: 20px; padding: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.07); }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.section-header h2 { margin: 0; font-size: 18px; color: #1e293b; }

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.skeleton-row {
    height: 100px; border-radius: 12px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%; animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.empty { text-align: center; padding: 50px; color: #cbd5e1; }
.empty-icon { font-size: 52px; margin-bottom: 12px; }

/* Permit cards */
.permits-list { display: flex; flex-direction: column; gap: 16px; }

.permit-card {
    border: 1px solid #e2e8f0; border-radius: 16px;
    padding: 20px; display: flex; flex-direction: column; gap: 12px;
}

.permit-top { display: flex; justify-content: space-between; align-items: center; }
.permit-num { font-size: 13px; font-weight: 700; color: #94a3b8; letter-spacing: 0.5px; }
.permit-type { font-size: 17px; font-weight: 700; color: #1e293b; }

.permit-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.pg-item { display: flex; flex-direction: column; gap: 2px; }
.pg-label { font-size: 12px; color: #94a3b8; }

.safety-block {
    background: #fff7ed; border: 1px solid #fed7aa;
    border-radius: 10px; padding: 10px 14px; font-size: 13px; color: #9a3412;
}
.safety-label { font-weight: 700; }

/* Briefings table */
.briefings-table { border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
.bt-header {
    display: grid; grid-template-columns: 100px 1.5fr 1.5fr 1fr 1fr 100px 32px;
    background: #1e5fa8; color: white;
    padding: 12px 16px; font-size: 12px; font-weight: 600; gap: 10px;
}
.bt-row {
    display: grid; grid-template-columns: 100px 1.5fr 1.5fr 1fr 1fr 100px 32px;
    padding: 13px 16px; font-size: 14px; gap: 10px;
    border-top: 1px solid #f1f5f9; align-items: center;
}
.bt-row:hover { background: #f8fafc; }
.bt-date { font-weight: 600; color: #1e293b; }
.bt-type { font-size: 13px; }

/* Control cards */
.control-list { display: flex; flex-direction: column; gap: 14px; }
.control-card {
    border: 1px solid #e2e8f0; border-radius: 16px;
    padding: 20px; display: flex; flex-direction: column; gap: 10px;
}
.control-top { display: flex; justify-content: space-between; align-items: flex-start; }
.control-name { font-size: 16px; font-weight: 700; color: #1e293b; }
.control-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
.defect-block {
    background: #fff5f5; border: 1px solid #fecaca;
    border-radius: 8px; padding: 10px 14px; font-size: 13px;
}
.notes-block { font-size: 13px; color: #64748b; font-style: italic; }

/* Hidden works */
.hidden-list { display: flex; flex-direction: column; gap: 16px; }
.hidden-card {
    border: 1px solid #e2e8f0; border-radius: 16px;
    padding: 20px; display: flex; flex-direction: column; gap: 12px;
}
.hidden-top { display: flex; justify-content: space-between; align-items: flex-start; }
.hidden-num { font-size: 13px; font-weight: 700; color: #94a3b8; }
.hidden-type { font-size: 17px; font-weight: 700; color: #1e293b; margin-top: 2px; }
.hidden-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.desc-block { font-size: 13px; color: #475569; background: #f8fafc; border-radius: 8px; padding: 10px 14px; }

/* Status controls */
.status-row { display: flex; gap: 6px; flex-wrap: wrap; }
.status-btn {
    padding: 5px 12px; border: 1.5px solid #e2e8f0;
    border-radius: 20px; background: white; color: #64748b;
    cursor: pointer; font-size: 12px; font-weight: 500; transition: all 0.15s;
}
.status-btn:hover { border-color: #1e5fa8; color: #1e5fa8; opacity: 1; }
.status-btn.active { background: #1e5fa8; color: white; border-color: #1e5fa8; }

/* Badge */
.badge { padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; white-space: nowrap; }

/* Card actions */
.card-actions { display: flex; gap: 8px; }

/* Buttons */
button {
    padding: 10px 18px; border: none; border-radius: 10px;
    background: #1e5fa8; color: white; cursor: pointer;
    font-size: 14px; font-weight: 500; transition: opacity 0.2s;
}
button:hover { opacity: 0.85; }
.cancel  { background: #64748b; }
.edit-btn { background: #f59e0b; }
.del-btn  { background: #fee2e2; color: #dc2626; }
.del-btn:hover { background: #fecaca; opacity: 1; }
.del-btn-sm {
    background: #fee2e2; color: #dc2626;
    border: none; border-radius: 6px; padding: 4px 8px;
    font-size: 12px; cursor: pointer; width: 28px; height: 28px;
    display: flex; align-items: center; justify-content: center;
}

/* Print buttons */
.print-btn { background: #1e5fa8; color: white; padding: 9px 16px; border-radius: 8px; font-size: 13px; }
.print-btn-sm {
    background: #e0f2fe; color: #0369a1;
    border: none; border-radius: 6px; padding: 4px 8px;
    font-size: 12px; cursor: pointer; width: 28px; height: 28px;
    display: flex; align-items: center; justify-content: center;
}

/* Utilities */
.bold { font-weight: 700; }
.text-gray { font-size: 12px; color: #94a3b8; }
.text-red { color: #ef4444; font-weight: 600; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 999;
}
.modal-content {
    background: white; width: 660px; max-height: 90vh; overflow-y: auto;
    padding: 36px; border-radius: 20px;
    display: flex; flex-direction: column; gap: 14px;
}
.modal-content h2 { margin: 0; color: #1e293b; font-size: 18px; }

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
input.error, select.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; }
.modal-actions { display: flex; gap: 10px; margin-top: 6px; }

</style>