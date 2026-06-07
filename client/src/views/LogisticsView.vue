<script setup>
import { ref, computed, onMounted } from 'vue'
import { API_BASE } from '@/utils/config.js'
import ExcelActions from '@/components/ExcelActions.vue'

const toasts = ref([])
const activeTab = ref('contracts')
const projects = ref([])

// --- Договора ---
const contracts = ref([])
const loadingContracts = ref(true)
const showContractModal = ref(false)
const selectedContract = ref(null)
const contractForm = ref({
    number: '',
    title: '',
    counterparty: '',
    type: 'Подряд',
    amount: '',
    status: 'Активный',
    start_date: '',
    end_date: '',
    project_id: null,
    description: ''
})
const contractErrors = ref({})

// --- Логистика ---
const logistics = ref([])
const loadingLogistics = ref(true)
const showLogisticsModal = ref(false)
const logisticsForm = ref({
    title: '',
    type: 'Доставка',
    from_address: '',
    to_address: '',
    cargo: '',
    driver: '',
    vehicle: '',
    status: 'Запланировано',
    scheduled_date: '',
    project_id: null,
    notes: ''
})
const logisticsErrors = ref({})

const CONTRACT_TYPES   = ['Подряд', 'Поставка', 'Аренда', 'Услуги', 'Прочее']
const CONTRACT_STATUSES = ['Активный', 'На согласовании', 'Выполнен', 'Расторгнут']
const LOGISTICS_TYPES   = ['Доставка', 'Вывоз', 'Перемещение', 'Аренда техники']
const LOGISTICS_STATUSES = ['Запланировано', 'В пути', 'Доставлено', 'Отменено']

const CONTRACT_STATUS_STYLE = {
    'Активный':          { bg: '#dcfce7', color: '#16a34a' },
    'На согласовании':   { bg: '#fef9c3', color: '#ca8a04' },
    'Выполнен':          { bg: '#e0f2fe', color: '#0369a1' },
    'Расторгнут':        { bg: '#fee2e2', color: '#dc2626' },
}

const LOGISTICS_STATUS_STYLE = {
    'Запланировано': { bg: '#f1f5f9', color: '#64748b' },
    'В пути':        { bg: '#fef9c3', color: '#ca8a04' },
    'Доставлено':    { bg: '#dcfce7', color: '#16a34a' },
    'Отменено':      { bg: '#fee2e2', color: '#dc2626' },
}

function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

async function fetchJSON(url, options = {}) {
    const res = await fetch(url, {
        ...options,
        headers: {
            Authorization: `Bearer ${getToken()}`,
            'Content-Type': 'application/json',
            ...options.headers
        }
    })
    if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || `Ошибка ${res.status}`)
    }
    return res.json()
}

// ==================== ДОГОВОРА ====================
async function loadContracts() {
    loadingContracts.value = true
    try { contracts.value = await fetchJSON(`${API_BASE}/api/contracts`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingContracts.value = false }
}

function validateContract() {
    const e = {}
    if (!contractForm.value.number.trim()) e.number = 'Введите номер договора'
    if (!contractForm.value.title.trim())  e.title  = 'Введите название'
    if (!contractForm.value.counterparty.trim()) e.counterparty = 'Введите контрагента'
    contractErrors.value = e
    return !Object.keys(e).length
}

async function saveContract() {
    if (!validateContract()) return
    try {
        const method = selectedContract.value ? 'PUT' : 'POST'
        const url = selectedContract.value
            ? `${API_BASE}/api/contracts/${selectedContract.value.id}`
            : `${API_BASE}/api/contracts`
        await fetchJSON(url, {
            method,
            body: JSON.stringify({
                ...contractForm.value,
                amount: contractForm.value.amount ? Number(contractForm.value.amount) : null
            })
        })
        showToast(selectedContract.value ? 'Договор обновлён' : 'Договор добавлен')
        closeContractModal()
        loadContracts()
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteContract(id) {
    if (!confirm('Удалить договор?')) return
    const backup = [...contracts.value]
    contracts.value = contracts.value.filter(c => c.id !== id)
    try {
        await fetchJSON(`${API_BASE}/api/contracts/${id}`, { method: 'DELETE' })
        showToast('Договор удалён')
    } catch (e) {
        contracts.value = backup
        showToast(e.message, 'error')
    }
}

function openEditContract(contract) {
    selectedContract.value = contract
    contractForm.value = { ...contract }
    showContractModal.value = true
}

function closeContractModal() {
    showContractModal.value = false
    selectedContract.value = null
    contractForm.value = {
        number: '', title: '', counterparty: '', type: 'Подряд',
        amount: '', status: 'Активный', start_date: '', end_date: '',
        project_id: null, description: ''
    }
    contractErrors.value = {}
}

// ==================== ЛОГИСТИКА ====================
async function loadLogistics() {
    loadingLogistics.value = true
    try { logistics.value = await fetchJSON(`${API_BASE}/api/logistics`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingLogistics.value = false }
}

function validateLogistics() {
    const e = {}
    if (!logisticsForm.value.title.trim()) e.title = 'Введите название'
    if (!logisticsForm.value.to_address.trim()) e.to_address = 'Введите адрес доставки'
    logisticsErrors.value = e
    return !Object.keys(e).length
}

async function saveLogistics() {
    if (!validateLogistics()) return
    try {
        await fetchJSON(`${API_BASE}/api/logistics`, {
            method: 'POST',
            body: JSON.stringify(logisticsForm.value)
        })
        showToast('Рейс добавлен')
        showLogisticsModal.value = false
        logisticsForm.value = {
            title: '', type: 'Доставка', from_address: '', to_address: '',
            cargo: '', driver: '', vehicle: '', status: 'Запланировано',
            scheduled_date: '', project_id: null, notes: ''
        }
        logisticsErrors.value = {}
        loadLogistics()
    } catch (e) { showToast(e.message, 'error') }
}

async function updateLogisticsStatus(item, status) {
    try {
        await fetchJSON(`${API_BASE}/api/logistics/${item.id}`, {
            method: 'PUT',
            body: JSON.stringify({ status })
        })
        item.status = status
        showToast('Статус обновлён')
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteLogistics(id) {
    if (!confirm('Удалить рейс?')) return
    const backup = [...logistics.value]
    logistics.value = logistics.value.filter(l => l.id !== id)
    try {
        await fetchJSON(`${API_BASE}/api/logistics/${id}`, { method: 'DELETE' })
        showToast('Рейс удалён')
    } catch (e) {
        logistics.value = backup
        showToast(e.message, 'error')
    }
}

// --- Фильтры ---
const contractSearch = ref('')
const contractStatusFilter = ref('')
const logisticsStatusFilter = ref('')

const filteredContracts = computed(() => {
    const q = contractSearch.value.toLowerCase()
    return contracts.value.filter(c => {
        const matchSearch = !q || c.title.toLowerCase().includes(q) ||
            c.number.toLowerCase().includes(q) || c.counterparty.toLowerCase().includes(q)
        const matchStatus = !contractStatusFilter.value || c.status === contractStatusFilter.value
        return matchSearch && matchStatus
    })
})

const filteredLogistics = computed(() => {
    return logistics.value.filter(l =>
        !logisticsStatusFilter.value || l.status === logisticsStatusFilter.value
    )
})

function formatMoney(n) {
    if (!n) return '—'
    return Number(n).toLocaleString('ru-RU') + ' ₽'
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

function isExpiringSoon(date) {
    if (!date) return false
    const diff = (new Date(date) - new Date()) / (1000 * 60 * 60 * 24)
    return diff >= 0 && diff <= 14
}

function isExpired(date) {
    if (!date) return false
    return new Date(date) < new Date()
}

onMounted(() => {
    loadContracts()
    loadLogistics()
    fetch(`${API_BASE}/api/projects`, {
        headers: { Authorization: `Bearer ${getToken()}` }
    }).then(r => r.json()).then(d => projects.value = d)
})
</script>

<template>
<div class="logistics-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <div class="top-bar">
        <div>
            <h1>Логистика и договора</h1>
            <p class="subtitle">Управление договорами и транспортными рейсами</p>
        </div>
        <ExcelActions entity="logistics" label="Логистика" @imported="loadLogistics" />
    </div>

    <!-- Табы -->
    <div class="tabs">
        <button class="tab-btn" :class="{ active: activeTab === 'contracts' }" @click="activeTab = 'contracts'">
            📄 Договора <span class="tab-count">{{ contracts.length }}</span>
        </button>
        <button class="tab-btn" :class="{ active: activeTab === 'logistics' }" @click="activeTab = 'logistics'">
            🚛 Логистика <span class="tab-count">{{ logistics.length }}</span>
        </button>
    </div>

    <!-- ==================== ДОГОВОРА ==================== -->
    <div v-if="activeTab === 'contracts'">

        <div class="section-header">
            <div class="filters">
                <input v-model="contractSearch" placeholder="Поиск по номеру, названию, контрагенту..." class="filter-input" />
                <select v-model="contractStatusFilter" class="filter-select">
                    <option value="">Все статусы</option>
                    <option v-for="s in CONTRACT_STATUSES" :key="s">{{ s }}</option>
                </select>
            </div>
            <button @click="showContractModal = true">+ Добавить договор</button>
        </div>

        <div v-if="loadingContracts" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!filteredContracts.length" class="empty">
            <div class="empty-icon">📄</div>
            <p>Договоров нет</p>
        </div>

        <div v-else class="contracts-list">
            <div v-for="c in filteredContracts" :key="c.id" class="contract-card">
                <div class="contract-top">
                    <div class="contract-num">№ {{ c.number }}</div>
                    <span class="status-badge" :style="{ background: CONTRACT_STATUS_STYLE[c.status]?.bg, color: CONTRACT_STATUS_STYLE[c.status]?.color }">
                        {{ c.status }}
                    </span>
                </div>

                <h3 class="contract-title">{{ c.title }}</h3>

                <div class="contract-meta">
                    <span>🏢 {{ c.counterparty }}</span>
                    <span>📁 {{ c.type }}</span>
                    <span v-if="c.amount">💰 {{ formatMoney(c.amount) }}</span>
                    <span v-if="c.project_name">🏗️ {{ c.project_name }}</span>
                </div>

                <div class="contract-dates">
                    <span>С {{ formatDate(c.start_date) }}</span>
                    <span v-if="c.end_date"
                        :class="{
                            'date-warning': isExpiringSoon(c.end_date),
                            'date-expired': isExpired(c.end_date) && c.status === 'Активный'
                        }"
                    >
                        по {{ formatDate(c.end_date) }}
                        <span v-if="isExpiringSoon(c.end_date)"> ⚠️ Скоро истекает</span>
                        <span v-if="isExpired(c.end_date) && c.status === 'Активный'"> ❗ Истёк</span>
                    </span>
                </div>

                <p v-if="c.description" class="contract-desc">{{ c.description }}</p>

                <div class="card-actions">
                    <button class="edit-btn" @click="openEditContract(c)">✏️ Редактировать</button>
                    <button class="del-btn" @click="deleteContract(c.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== ЛОГИСТИКА ==================== -->
    <div v-if="activeTab === 'logistics'">

        <div class="section-header">
            <div class="filters">
                <select v-model="logisticsStatusFilter" class="filter-select">
                    <option value="">Все статусы</option>
                    <option v-for="s in LOGISTICS_STATUSES" :key="s">{{ s }}</option>
                </select>
            </div>
            <button @click="showLogisticsModal = true">+ Добавить рейс</button>
        </div>

        <div v-if="loadingLogistics" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>

        <div v-else-if="!filteredLogistics.length" class="empty">
            <div class="empty-icon">🚛</div>
            <p>Рейсов нет</p>
        </div>

        <div v-else class="logistics-list">
            <div v-for="l in filteredLogistics" :key="l.id" class="logistics-card">
                <div class="logistics-top">
                    <div class="logistics-type">{{ l.type }}</div>
                    <span class="status-badge" :style="{ background: LOGISTICS_STATUS_STYLE[l.status]?.bg, color: LOGISTICS_STATUS_STYLE[l.status]?.color }">
                        {{ l.status }}
                    </span>
                </div>

                <h3>{{ l.title }}</h3>

                <div class="route">
                    <div class="route-point from">
                        <span class="route-dot" />
                        <span>{{ l.from_address || 'Склад' }}</span>
                    </div>
                    <div class="route-line" />
                    <div class="route-point to">
                        <span class="route-dot to-dot" />
                        <span>{{ l.to_address }}</span>
                    </div>
                </div>

                <div class="logistics-meta">
                    <span v-if="l.cargo">📦 {{ l.cargo }}</span>
                    <span v-if="l.driver">👤 {{ l.driver }}</span>
                    <span v-if="l.vehicle">🚛 {{ l.vehicle }}</span>
                    <span v-if="l.scheduled_date">📅 {{ formatDate(l.scheduled_date) }}</span>
                    <span v-if="l.project_name">🏗️ {{ l.project_name }}</span>
                </div>

                <p v-if="l.notes" class="logistics-notes">{{ l.notes }}</p>

                <!-- Смена статуса -->
                <div class="status-btns">
                    <button
                        v-for="s in LOGISTICS_STATUSES" :key="s"
                        class="status-change-btn"
                        :class="{ active: l.status === s }"
                        @click="updateLogisticsStatus(l, s)"
                    >{{ s }}</button>
                </div>

                <div class="card-actions">
                    <button class="del-btn" @click="deleteLogistics(l.id)">Удалить</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ==================== МОДАЛКА: ДОГОВОР ==================== -->
    <div v-if="showContractModal" class="modal" @click.self="closeContractModal">
        <div class="modal-content">
            <h2>{{ selectedContract ? 'Редактировать договор' : 'Новый договор' }}</h2>

            <div class="form-row">
                <div class="field">
                    <input v-model="contractForm.number" placeholder="Номер договора *" :class="{ error: contractErrors.number }" />
                    <span v-if="contractErrors.number" class="field-error">{{ contractErrors.number }}</span>
                </div>
                <div class="field">
                    <input v-model="contractForm.title" placeholder="Название *" :class="{ error: contractErrors.title }" />
                    <span v-if="contractErrors.title" class="field-error">{{ contractErrors.title }}</span>
                </div>
            </div>

            <div class="field">
                <input v-model="contractForm.counterparty" placeholder="Контрагент *" :class="{ error: contractErrors.counterparty }" />
                <span v-if="contractErrors.counterparty" class="field-error">{{ contractErrors.counterparty }}</span>
            </div>

            <div class="form-row">
                <div class="field">
                    <label class="select-label">Тип</label>
                    <select v-model="contractForm.type">
                        <option v-for="t in CONTRACT_TYPES" :key="t">{{ t }}</option>
                    </select>
                </div>
                <div class="field">
                    <label class="select-label">Статус</label>
                    <select v-model="contractForm.status">
                        <option v-for="s in CONTRACT_STATUSES" :key="s">{{ s }}</option>
                    </select>
                </div>
            </div>

            <input v-model="contractForm.amount" type="number" placeholder="Сумма (₽)" />

            <div class="form-row">
                <div class="field">
                    <label class="select-label">Дата начала</label>
                    <input v-model="contractForm.start_date" type="date" />
                </div>
                <div class="field">
                    <label class="select-label">Дата окончания</label>
                    <input v-model="contractForm.end_date" type="date" />
                </div>
            </div>

            <label class="select-label">Объект</label>
            <select v-model="contractForm.project_id">
                <option :value="null">Без объекта</option>
                <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>

            <textarea v-model="contractForm.description" placeholder="Описание" />

            <div class="modal-actions">
                <button @click="saveContract">{{ selectedContract ? 'Сохранить' : 'Создать' }}</button>
                <button class="cancel" @click="closeContractModal">Отмена</button>
            </div>
        </div>
    </div>

    <!-- ==================== МОДАЛКА: ЛОГИСТИКА ==================== -->
    <div v-if="showLogisticsModal" class="modal" @click.self="showLogisticsModal = false">
        <div class="modal-content">
            <h2>Новый рейс</h2>

            <div class="field">
                <input v-model="logisticsForm.title" placeholder="Название рейса *" :class="{ error: logisticsErrors.title }" />
                <span v-if="logisticsErrors.title" class="field-error">{{ logisticsErrors.title }}</span>
            </div>

            <label class="select-label">Тип</label>
            <select v-model="logisticsForm.type">
                <option v-for="t in LOGISTICS_TYPES" :key="t">{{ t }}</option>
            </select>

            <input v-model="logisticsForm.from_address" placeholder="Откуда (адрес отправки)" />
            <div class="field">
                <input v-model="logisticsForm.to_address" placeholder="Куда (адрес доставки) *" :class="{ error: logisticsErrors.to_address }" />
                <span v-if="logisticsErrors.to_address" class="field-error">{{ logisticsErrors.to_address }}</span>
            </div>

            <input v-model="logisticsForm.cargo" placeholder="Груз / материалы" />

            <div class="form-row">
                <input v-model="logisticsForm.driver" placeholder="Водитель" />
                <input v-model="logisticsForm.vehicle" placeholder="Транспорт (гос. номер)" />
            </div>

            <div class="form-row">
                <div class="field">
                    <label class="select-label">Дата</label>
                    <input v-model="logisticsForm.scheduled_date" type="date" />
                </div>
                <div class="field">
                    <label class="select-label">Статус</label>
                    <select v-model="logisticsForm.status">
                        <option v-for="s in LOGISTICS_STATUSES" :key="s">{{ s }}</option>
                    </select>
                </div>
            </div>

            <label class="select-label">Объект</label>
            <select v-model="logisticsForm.project_id">
                <option :value="null">Без объекта</option>
                <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>

            <textarea v-model="logisticsForm.notes" placeholder="Примечания" />

            <div class="modal-actions">
                <button @click="saveLogistics">Создать</button>
                <button class="cancel" @click="showLogisticsModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>

.logistics-page { padding: 40px; }

.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 12px; color: white; font-size: 14px; animation: slide-in 0.3s ease; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }
@keyframes slide-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }

.top-bar { margin-bottom: 24px; }
.top-bar h1 { margin: 0 0 4px; font-size: 32px; }
.subtitle { margin: 0; color: #94a3b8; font-size: 14px; }

/* Tabs */
.tabs { display: flex; gap: 8px; margin-bottom: 24px; }
.tab-btn {
    padding: 12px 24px; border: 2px solid #e2e8f0;
    border-radius: 14px; background: white; color: #64748b;
    cursor: pointer; font-size: 15px; font-weight: 600;
    display: flex; align-items: center; gap: 8px;
    transition: all 0.2s;
}
.tab-btn:hover { border-color: #0ea5e9; color: #0ea5e9; opacity: 1; }
.tab-btn.active { background: #0ea5e9; color: white; border-color: #0ea5e9; }
.tab-count {
    background: rgba(255,255,255,0.3);
    padding: 2px 8px; border-radius: 20px; font-size: 12px;
}
.tab-btn:not(.active) .tab-count { background: #f1f5f9; color: #64748b; }

/* Section header */
.section-header {
    display: flex; justify-content: space-between;
    align-items: center; gap: 16px; margin-bottom: 20px; flex-wrap: wrap;
}

.filters { display: flex; gap: 10px; flex: 1; flex-wrap: wrap; }
.filter-input {
    flex: 1; min-width: 200px;
    padding: 11px 16px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
}
.filter-select {
    padding: 11px 16px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
    background: white; cursor: pointer;
}

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 12px; }
.skeleton-row {
    height: 120px; border-radius: 18px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.empty { text-align: center; padding: 60px; color: #cbd5e1; }
.empty-icon { font-size: 56px; margin-bottom: 12px; }

/* Contracts */
.contracts-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 18px; }

.contract-card {
    background: white; border-radius: 20px; padding: 24px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
    display: flex; flex-direction: column; gap: 10px;
}

.contract-top { display: flex; justify-content: space-between; align-items: center; }
.contract-num { font-size: 13px; font-weight: 700; color: #94a3b8; letter-spacing: 0.5px; }
.contract-title { margin: 0; font-size: 17px; color: #1e293b; }

.contract-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 13px; color: #64748b; }
.contract-dates { display: flex; gap: 12px; font-size: 13px; color: #64748b; }
.date-warning { color: #f59e0b; font-weight: 600; }
.date-expired { color: #ef4444; font-weight: 600; }
.contract-desc { font-size: 13px; color: #94a3b8; margin: 0; font-style: italic; }

/* Logistics */
.logistics-list { display: flex; flex-direction: column; gap: 16px; }

.logistics-card {
    background: white; border-radius: 20px; padding: 24px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.07);
    display: flex; flex-direction: column; gap: 10px;
}

.logistics-top { display: flex; justify-content: space-between; align-items: center; }
.logistics-type {
    font-size: 12px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 1px; color: #94a3b8;
}
.logistics-card h3 { margin: 0; font-size: 17px; }

/* Route */
.route { display: flex; align-items: center; gap: 8px; padding: 12px 0; }
.route-point { display: flex; align-items: center; gap: 8px; font-size: 14px; }
.route-dot {
    width: 10px; height: 10px; border-radius: 50%;
    background: #94a3b8; flex-shrink: 0;
}
.to-dot { background: #4f46e5; }
.route-line { flex: 1; height: 2px; background: #e2e8f0; min-width: 20px; }

.logistics-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 13px; color: #64748b; }
.logistics-notes { font-size: 13px; color: #94a3b8; margin: 0; font-style: italic; }

/* Status buttons */
.status-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.status-change-btn {
    padding: 5px 12px; border: 1.5px solid #e2e8f0;
    border-radius: 20px; background: white; color: #64748b;
    cursor: pointer; font-size: 12px; font-weight: 500;
    transition: all 0.15s;
}
.status-change-btn:hover { border-color: #0ea5e9; color: #0ea5e9; opacity: 1; }
.status-change-btn.active { background: #0ea5e9; color: white; border-color: #0ea5e9; }

/* Status badge */
.status-badge {
    font-size: 12px; font-weight: 700;
    padding: 4px 12px; border-radius: 20px;
}

/* Card actions */
.card-actions { display: flex; gap: 8px; margin-top: 4px; }

/* Buttons */
button {
    padding: 10px 18px; border: none; border-radius: 12px;
    background: #0ea5e9; color: white; cursor: pointer;
    font-size: 14px; transition: opacity 0.2s;
}
button:hover { opacity: 0.85; }
.edit-btn { background: #f59e0b; }
.del-btn  { background: #fee2e2; color: #dc2626; }
.del-btn:hover { background: #fecaca; opacity: 1; }
.cancel { background: #64748b; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 999;
}
.modal-content {
    background: white; width: 600px; padding: 40px;
    border-radius: 24px; display: flex; flex-direction: column; gap: 14px;
    max-height: 90vh; overflow-y: auto;
}
.modal-content h2 { margin: 0; }

.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 4px; }

input, select, textarea {
    padding: 12px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
    font-family: inherit; background: white;
}
textarea { min-height: 80px; resize: vertical; }
input.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; padding-left: 4px; }
.select-label { font-size: 13px; color: #64748b; }
.modal-actions { display: flex; gap: 12px; margin-top: 4px; }

</style>