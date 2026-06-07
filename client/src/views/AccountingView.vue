<script setup>
import { ref, computed, onMounted } from 'vue'
import { API_BASE } from '@/utils/config.js'
import ExcelActions from '@/components/ExcelActions.vue'

// ── Auth ─────────────────────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('token') }
function authHeader() {
    return { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' }
}

async function fetchJSON(url, options = {}) {
    const res = await fetch(url, {
        ...options,
        headers: { ...authHeader(), ...options.headers },
    })
    if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || `Ошибка ${res.status}`)
    }
    return res.json()
}

// ── Toast ─────────────────────────────────────────────────────────────────────
const toasts = ref([])
function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id) }, 3200)
}

// ── Tabs ─────────────────────────────────────────────────────────────────────
const activeTab = ref('transactions')
const TABS = [
    { key: 'transactions', label: '💳 Транзакции' },
    { key: 'salaries',     label: '👷 Зарплаты' },
    { key: 'budgets',      label: '📊 Бюджеты' },
    { key: 'contracts',    label: '📄 Договора' },
    { key: 'projects',     label: '🏗️ По проектам' },
    { key: 'report',       label: '📋 Отчёт расходов' },
]

// ── Shared ────────────────────────────────────────────────────────────────────
const projects  = ref([])
const summary   = ref({
    income: 0, expense: 0, salary_total: 0, salary_unpaid: 0,
    contracts_active: 0, ks2_total: 0, ks3_certified: 0,
})

const balance = computed(() => summary.value.income - summary.value.expense)

// ── Transactions ──────────────────────────────────────────────────────────────
const transactions  = ref([])
const loadingTx     = ref(true)
const showTxModal   = ref(false)
const txSearch      = ref('')
const txFilterType  = ref('all')

const txForm = ref({
    type: 'income', amount: '', category: '', description: '',
    project_id: null, date: today(),
})
const txErrors = ref({})

const txFiltered = computed(() => {
    let list = transactions.value
    if (txFilterType.value !== 'all') list = list.filter(t => t.type === txFilterType.value)
    const q = txSearch.value.toLowerCase()
    if (q) list = list.filter(t =>
        t.category?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.project_name?.toLowerCase().includes(q)
    )
    return list
})

async function loadTransactions() {
    loadingTx.value = true
    try { transactions.value = await fetchJSON(`${API_BASE}/api/accounting/transactions`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingTx.value = false }
}

function validateTx() {
    const e = {}
    if (!txForm.value.amount || Number(txForm.value.amount) <= 0) e.amount   = 'Введите сумму'
    if (!txForm.value.category.trim())                            e.category = 'Введите категорию'
    if (!txForm.value.date)                                       e.date     = 'Укажите дату'
    txErrors.value = e
    return !Object.keys(e).length
}

async function addTransaction() {
    if (!validateTx()) return
    try {
        await fetchJSON(`${API_BASE}/api/accounting/transactions`, {
            method: 'POST',
            body: JSON.stringify({ ...txForm.value, amount: Number(txForm.value.amount) }),
        })
        showToast('Транзакция добавлена')
        showTxModal.value = false
        txForm.value = { type: 'income', amount: '', category: '', description: '', project_id: null, date: today() }
        txErrors.value = {}
        await Promise.all([loadTransactions(), loadSummary()])
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteTransaction(id) {
    if (!confirm('Удалить транзакцию?')) return
    transactions.value = transactions.value.filter(t => t.id !== id)
    try {
        await fetchJSON(`${API_BASE}/api/accounting/transactions/${id}`, { method: 'DELETE' })
        showToast('Транзакция удалена')
        loadSummary()
    } catch (e) { showToast(e.message, 'error') }
}

// ── Salaries ──────────────────────────────────────────────────────────────────
const salaries    = ref([])
const loadingSal  = ref(true)
const showSalModal = ref(false)
const salSearch   = ref('')

const salForm = ref({ employee: '', amount: '', month: '', status: 'Не выплачена' })
const salErrors = ref({})

const salFiltered = computed(() => {
    const q = salSearch.value.toLowerCase()
    if (!q) return salaries.value
    return salaries.value.filter(s => s.employee?.toLowerCase().includes(q))
})

const salTotal   = computed(() => salaries.value.reduce((s, r) => s + Number(r.amount), 0))
const salUnpaid  = computed(() => salaries.value.filter(s => s.status === 'Не выплачена').reduce((s, r) => s + Number(r.amount), 0))

async function loadSalaries() {
    loadingSal.value = true
    try { salaries.value = await fetchJSON(`${API_BASE}/api/accounting/salaries`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingSal.value = false }
}

function validateSal() {
    const e = {}
    if (!salForm.value.employee.trim())                            e.employee = 'Введите сотрудника'
    if (!salForm.value.amount || Number(salForm.value.amount) <= 0) e.amount  = 'Введите сумму'
    if (!salForm.value.month)                                       e.month   = 'Укажите месяц'
    salErrors.value = e
    return !Object.keys(e).length
}

async function addSalary() {
    if (!validateSal()) return
    try {
        await fetchJSON(`${API_BASE}/api/accounting/salaries`, {
            method: 'POST',
            body: JSON.stringify({ ...salForm.value, amount: Number(salForm.value.amount) }),
        })
        showToast('Запись добавлена')
        showSalModal.value = false
        salForm.value = { employee: '', amount: '', month: '', status: 'Не выплачена' }
        salErrors.value = {}
        await Promise.all([loadSalaries(), loadSummary()])
    } catch (e) { showToast(e.message, 'error') }
}

async function toggleSalaryStatus(sal) {
    const newStatus = sal.status === 'Выплачена' ? 'Не выплачена' : 'Выплачена'
    try {
        await fetchJSON(`${API_BASE}/api/accounting/salaries/${sal.id}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus }),
        })
        sal.status = newStatus
        loadSummary()
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteSalary(id) {
    if (!confirm('Удалить запись?')) return
    salaries.value = salaries.value.filter(s => s.id !== id)
    try {
        await fetchJSON(`${API_BASE}/api/accounting/salaries/${id}`, { method: 'DELETE' })
        showToast('Запись удалена')
        loadSummary()
    } catch (e) { showToast(e.message, 'error') }
}

// ── Budgets ───────────────────────────────────────────────────────────────────
const budgets       = ref([])
const loadingBudgets = ref(true)
const showBudgetModal = ref(false)
const budgetForm    = ref({ project_id: null, planned: '' })
const budgetErrors  = ref({})

async function loadBudgets() {
    loadingBudgets.value = true
    try { budgets.value = await fetchJSON(`${API_BASE}/api/accounting/budgets`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingBudgets.value = false }
}

function validateBudget() {
    const e = {}
    if (!budgetForm.value.project_id)                                   e.project = 'Выберите проект'
    if (!budgetForm.value.planned || Number(budgetForm.value.planned) <= 0) e.planned = 'Введите плановый бюджет'
    budgetErrors.value = e
    return !Object.keys(e).length
}

async function saveBudget() {
    if (!validateBudget()) return
    try {
        await fetchJSON(`${API_BASE}/api/accounting/budgets`, {
            method: 'POST',
            body: JSON.stringify({ project_id: budgetForm.value.project_id, planned: Number(budgetForm.value.planned) }),
        })
        showToast('Бюджет сохранён')
        showBudgetModal.value = false
        budgetForm.value = { project_id: null, planned: '' }
        budgetErrors.value = {}
        loadBudgets()
    } catch (e) { showToast(e.message, 'error') }
}

async function deleteBudget(id) {
    if (!confirm('Удалить бюджет?')) return
    budgets.value = budgets.value.filter(b => b.id !== id)
    try {
        await fetchJSON(`${API_BASE}/api/accounting/budgets/${id}`, { method: 'DELETE' })
        showToast('Бюджет удалён')
    } catch (e) { showToast(e.message, 'error') }
}

// Budget helpers
function budgetActual(b) { return Number(b.tx_expenses) + Number(b.ks2_total) }
function pct(val, of) {
    const v = Number(val), o = Number(of)
    if (!o) return 0
    return Math.min(Math.round(v / o * 100), 100)
}

// ── Contracts ─────────────────────────────────────────────────────────────────
const contracts        = ref([])
const loadingContracts = ref(true)

const totalContractsAmount = computed(() =>
    contracts.value.filter(c => c.status === 'Активный').reduce((s, c) => s + Number(c.amount || 0), 0)
)

async function loadContracts() {
    loadingContracts.value = true
    try {
        const data = await fetchJSON(`${API_BASE}/api/contracts`)
        contracts.value = Array.isArray(data) ? data : []
    } catch (e) {
        contracts.value = []
    } finally {
        loadingContracts.value = false
    }
}

// ── Project report ────────────────────────────────────────────────────────────
const projectReport = ref([])
const loadingPR     = ref(false)

async function loadProjectReport() {
    loadingPR.value = true
    try { projectReport.value = await fetchJSON(`${API_BASE}/api/accounting/project-report`) }
    catch (e) { showToast(e.message, 'error') }
    finally { loadingPR.value = false }
}

// ── Expense report (by category) ─────────────────────────────────────────────
const categoryReport = computed(() => {
    const map = {}
    // Expense transactions
    transactions.value
        .filter(t => t.type === 'expense')
        .forEach(t => { const c = t.category || 'Прочее'; map[c] = (map[c] || 0) + Number(t.amount) })
    // Salaries as one category
    const salSum = salaries.value.reduce((s, r) => s + Number(r.amount), 0)
    if (salSum > 0) map['Зарплаты'] = (map['Зарплаты'] || 0) + salSum

    return Object.entries(map)
        .map(([category, total]) => ({ category, total }))
        .sort((a, b) => b.total - a.total)
})

const totalExpenseReport = computed(() =>
    categoryReport.value.reduce((s, r) => s + r.total, 0)
)

// ── Summary ───────────────────────────────────────────────────────────────────
async function loadSummary() {
    try { summary.value = await fetchJSON(`${API_BASE}/api/accounting/summary`) }
    catch (e) { /* silent */ }
}

// ── Formatters ────────────────────────────────────────────────────────────────
function fmt(n) {
    return Number(n || 0).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' ₽'
}
function fmtDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}
function today() { return new Date().toISOString().split('T')[0] }

// ── Init ─────────────────────────────────────────────────────────────────────
onMounted(async () => {
    const res = await fetch(`${API_BASE}/api/projects`, { headers: authHeader() })
    projects.value = await res.json()
    await Promise.all([
        loadSummary(),
        loadTransactions(),
        loadSalaries(),
        loadBudgets(),
        loadContracts(),
        loadProjectReport(),
    ])
})
</script>

<template>
<div class="acc-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <h1 class="page-title">Бухгалтерия</h1>

    <!-- ── Сводные карточки ──────────────────────────────────────────────── -->
    <div class="summary-grid">
        <div class="sum-card income">
            <div class="sum-icon">📈</div>
            <div class="sum-val">{{ fmt(summary.income) }}</div>
            <div class="sum-label">Доходы</div>
        </div>
        <div class="sum-card expense">
            <div class="sum-icon">📉</div>
            <div class="sum-val">{{ fmt(summary.expense + summary.salary_total) }}</div>
            <div class="sum-label">Расходы (вкл. зарплаты)</div>
        </div>
        <div class="sum-card" :class="balance >= 0 ? 'balance-pos' : 'balance-neg'">
            <div class="sum-icon">💰</div>
            <div class="sum-val">{{ fmt(balance) }}</div>
            <div class="sum-label">Баланс</div>
        </div>
        <div class="sum-card salary">
            <div class="sum-icon">👷</div>
            <div class="sum-val">{{ fmt(summary.salary_unpaid) }}</div>
            <div class="sum-label">К выплате (зарплаты)</div>
        </div>
        <div class="sum-card ks2">
            <div class="sum-icon">📋</div>
            <div class="sum-val">{{ fmt(summary.ks2_total) }}</div>
            <div class="sum-label">КС-2 (принято работ)</div>
        </div>
        <div class="sum-card ks3">
            <div class="sum-icon">✅</div>
            <div class="sum-val">{{ fmt(summary.ks3_certified) }}</div>
            <div class="sum-label">КС-3 (утверждено)</div>
        </div>
        <div class="sum-card contracts">
            <div class="sum-icon">📄</div>
            <div class="sum-val">{{ fmt(summary.contracts_active) }}</div>
            <div class="sum-label">Активные договора</div>
        </div>
    </div>

    <!-- ── Табы ──────────────────────────────────────────────────────────── -->
    <div class="tabs">
        <button
            v-for="t in TABS" :key="t.key"
            class="tab-btn"
            :class="{ active: activeTab === t.key }"
            @click="activeTab = t.key"
        >{{ t.label }}</button>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ТРАНЗАКЦИИ
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'transactions'" class="section">
        <div class="section-header">
            <h2>Транзакции</h2>
            <div class="top-right">
                <ExcelActions entity="transactions" label="Транзакции" @imported="loadTransactions" />
                <button class="btn-primary" @click="showTxModal = true">+ Добавить</button>
            </div>
        </div>

        <!-- Фильтры -->
        <div class="filter-row">
            <input v-model="txSearch" class="search-input" placeholder="Поиск по категории, описанию…" />
            <div class="type-filter">
                <button :class="{ active: txFilterType === 'all' }"     @click="txFilterType = 'all'">Все</button>
                <button :class="{ active: txFilterType === 'income' }"  @click="txFilterType = 'income'">Доходы</button>
                <button :class="{ active: txFilterType === 'expense' }" @click="txFilterType = 'expense'">Расходы</button>
            </div>
        </div>

        <div v-if="loadingTx" class="skeleton-list">
            <div v-for="i in 5" :key="i" class="skeleton-row" />
        </div>
        <div v-else-if="!txFiltered.length" class="empty">Транзакций нет</div>
        <div v-else class="tx-list">
            <div
                v-for="tx in txFiltered" :key="tx.id"
                class="tx-row"
            >
                <div class="tx-dot" :class="tx.type" />
                <div class="tx-info">
                    <div class="tx-cat">{{ tx.category }}</div>
                    <div class="tx-desc">
                        {{ tx.description || '—' }}
                        <span v-if="tx.project_name" class="tx-project">· 🏗️ {{ tx.project_name }}</span>
                    </div>
                </div>
                <div class="tx-date">{{ fmtDate(tx.date) }}</div>
                <div class="tx-amount" :class="tx.type">
                    {{ tx.type === 'income' ? '+' : '−' }}{{ fmt(tx.amount) }}
                </div>
                <button class="btn-del" title="Удалить" @click="deleteTransaction(tx.id)">✕</button>
            </div>
        </div>

        <!-- Итог по фильтру -->
        <div v-if="txFiltered.length" class="tx-footer">
            <span>Итого доходов: <b class="clr-income">+{{ fmt(txFiltered.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0)) }}</b></span>
            <span>Итого расходов: <b class="clr-expense">−{{ fmt(txFiltered.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0)) }}</b></span>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ЗАРПЛАТЫ
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'salaries'" class="section">
        <div class="section-header">
            <h2>Зарплатная ведомость</h2>
            <div class="top-right">
                <ExcelActions entity="salaries" label="Зарплаты" @imported="loadSalaries" />
                <button class="btn-primary" @click="showSalModal = true">+ Добавить</button>
            </div>
        </div>

        <input v-model="salSearch" class="search-input" placeholder="Поиск по сотруднику…" style="margin-bottom:14px" />

        <div v-if="loadingSal" class="skeleton-list">
            <div v-for="i in 4" :key="i" class="skeleton-row" />
        </div>
        <div v-else-if="!salFiltered.length" class="empty">Записей нет</div>
        <div v-else>
            <div class="sal-total">
                Итого: <b>{{ fmt(salTotal) }}</b> · К выплате: <b class="clr-expense">{{ fmt(salUnpaid) }}</b>
            </div>
            <div class="sal-list">
                <div v-for="sal in salFiltered" :key="sal.id" class="sal-row">
                    <div class="sal-avatar">{{ sal.employee?.[0]?.toUpperCase() }}</div>
                    <div class="sal-info">
                        <div class="sal-name">{{ sal.employee }}</div>
                        <div class="sal-month">{{ sal.month }}</div>
                    </div>
                    <div class="sal-amount">{{ fmt(sal.amount) }}</div>
                    <button
                        class="status-btn"
                        :class="sal.status === 'Выплачена' ? 'paid' : 'unpaid'"
                        @click="toggleSalaryStatus(sal)"
                    >{{ sal.status }}</button>
                    <button class="btn-del" @click="deleteSalary(sal.id)">✕</button>
                </div>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         БЮДЖЕТЫ
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'budgets'" class="section">
        <div class="section-header">
            <h2>Бюджеты проектов</h2>
            <button class="btn-primary" @click="showBudgetModal = true">+ Добавить</button>
        </div>

        <div v-if="loadingBudgets" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>
        <div v-else-if="!budgets.length" class="empty">Бюджетов нет</div>
        <div v-else class="budget-list">
            <div v-for="b in budgets" :key="b.id" class="budget-card">
                <div class="budget-top">
                    <h3>{{ b.project_name || 'Проект #' + b.project_id }}</h3>
                    <div class="budget-top-right">
                        <span class="budget-status" :class="budgetActual(b) > Number(b.planned) ? 'over' : 'ok'">
                            {{ budgetActual(b) > Number(b.planned) ? '⚠️ Перерасход' : '✅ В рамках' }}
                        </span>
                        <button class="btn-del" @click="deleteBudget(b.id)">✕</button>
                    </div>
                </div>

                <div class="budget-bars">
                    <!-- План -->
                    <div class="budget-bar-row">
                        <span class="bar-label">План</span>
                        <div class="bar-track">
                            <div class="bar-fill plan-fill" style="width:100%" />
                        </div>
                        <span class="bar-val">{{ fmt(b.planned) }}</span>
                    </div>
                    <!-- Транзакции (расходы) -->
                    <div class="budget-bar-row">
                        <span class="bar-label">Транзакции</span>
                        <div class="bar-track">
                            <div
                                class="bar-fill"
                                :class="Number(b.tx_expenses) > Number(b.planned) ? 'over-fill' : 'tx-fill'"
                                :style="{ width: pct(b.tx_expenses, b.planned) + '%' }"
                            />
                        </div>
                        <span class="bar-val">{{ fmt(b.tx_expenses) }}</span>
                    </div>
                    <!-- КС-2 -->
                    <div class="budget-bar-row">
                        <span class="bar-label">КС-2</span>
                        <div class="bar-track">
                            <div
                                class="bar-fill ks2-fill"
                                :style="{ width: pct(b.ks2_total, b.planned) + '%' }"
                            />
                        </div>
                        <span class="bar-val">{{ fmt(b.ks2_total) }}</span>
                    </div>
                </div>

                <div class="budget-summary-row">
                    <span>Всего затрат: <b>{{ fmt(budgetActual(b)) }}</b></span>
                    <span :class="budgetActual(b) > Number(b.planned) ? 'clr-expense' : 'clr-income'">
                        {{ budgetActual(b) > Number(b.planned) ? '▲ Перерасход: ' : '▼ Экономия: ' }}
                        <b>{{ fmt(Math.abs(Number(b.planned) - budgetActual(b))) }}</b>
                    </span>
                </div>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ДОГОВОРА
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'contracts'" class="section">
        <div class="section-header">
            <h2>Суммы по договорам</h2>
        </div>

        <div v-if="loadingContracts" class="skeleton-list">
            <div v-for="i in 3" :key="i" class="skeleton-row" />
        </div>
        <div v-else-if="!contracts.length" class="empty">Договоров нет</div>
        <div v-else class="table-wrap">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Договор</th>
                        <th>Контрагент</th>
                        <th>Тип</th>
                        <th>Статус</th>
                        <th class="num-col">Сумма, ₽</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="c in contracts" :key="c.id">
                        <td><b>{{ c.number }}</b> — {{ c.title }}</td>
                        <td>{{ c.counterparty }}</td>
                        <td>{{ c.type }}</td>
                        <td>
                            <span class="ct-status" :class="{
                                'ct-active':  c.status === 'Активный',
                                'ct-done':    c.status === 'Выполнен',
                                'ct-cancel':  c.status === 'Расторгнут',
                            }">{{ c.status }}</span>
                        </td>
                        <td class="num-col">{{ c.amount ? fmt(c.amount) : '—' }}</td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="4" class="foot-label">Итого по активным:</td>
                        <td class="num-col foot-total">{{ fmt(totalContractsAmount) }}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ПО ПРОЕКТАМ
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'projects'" class="section">
        <div class="section-header">
            <h2>Финансы по проектам</h2>
        </div>

        <div v-if="loadingPR" class="skeleton-list">
            <div v-for="i in 4" :key="i" class="skeleton-row" />
        </div>
        <div v-else-if="!projectReport.length" class="empty">Данных нет</div>
        <div v-else class="table-wrap">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Проект</th>
                        <th class="num-col">Бюджет план, ₽</th>
                        <th class="num-col">Доходы, ₽</th>
                        <th class="num-col">Расходы, ₽</th>
                        <th class="num-col">КС-2, ₽</th>
                        <th class="num-col">Прибыль, ₽</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="p in projectReport" :key="p.id">
                        <td>{{ p.name }}</td>
                        <td class="num-col">{{ p.planned > 0 ? fmt(p.planned) : '—' }}</td>
                        <td class="num-col clr-income">{{ fmt(p.income) }}</td>
                        <td class="num-col clr-expense">{{ fmt(p.expense) }}</td>
                        <td class="num-col">{{ fmt(p.ks2_total) }}</td>
                        <td class="num-col" :class="Number(p.income) - Number(p.expense) >= 0 ? 'clr-income' : 'clr-expense'">
                            {{ fmt(Number(p.income) - Number(p.expense)) }}
                        </td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td class="foot-label">Итого:</td>
                        <td class="num-col foot-total">{{ fmt(projectReport.reduce((s,p)=>s+Number(p.planned),0)) }}</td>
                        <td class="num-col clr-income foot-total">{{ fmt(projectReport.reduce((s,p)=>s+Number(p.income),0)) }}</td>
                        <td class="num-col clr-expense foot-total">{{ fmt(projectReport.reduce((s,p)=>s+Number(p.expense),0)) }}</td>
                        <td class="num-col foot-total">{{ fmt(projectReport.reduce((s,p)=>s+Number(p.ks2_total),0)) }}</td>
                        <td class="num-col foot-total"
                            :class="projectReport.reduce((s,p)=>s+Number(p.income)-Number(p.expense),0) >= 0 ? 'clr-income' : 'clr-expense'">
                            {{ fmt(projectReport.reduce((s,p)=>s+Number(p.income)-Number(p.expense),0)) }}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         ОТЧЁТ РАСХОДОВ ПО КАТЕГОРИЯМ
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="activeTab === 'report'" class="section">
        <h2>Отчёт расходов по категориям</h2>
        <p class="report-hint">Включает расходные транзакции и все зарплаты.</p>

        <div v-if="!categoryReport.length" class="empty">Нет данных о расходах</div>
        <div v-else>
            <div class="report-total">
                Общие расходы: <b>{{ fmt(totalExpenseReport) }}</b>
            </div>
            <div class="report-list">
                <div v-for="item in categoryReport" :key="item.category" class="report-row">
                    <div class="report-cat">{{ item.category }}</div>
                    <div class="report-bar-wrap">
                        <div class="bar-track">
                            <div
                                class="bar-fill plan-fill"
                                :style="{ width: (item.total / totalExpenseReport * 100).toFixed(1) + '%' }"
                            />
                        </div>
                        <span class="report-pct">{{ (item.total / totalExpenseReport * 100).toFixed(1) }}%</span>
                    </div>
                    <div class="report-val">{{ fmt(item.total) }}</div>
                </div>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         МОДАЛКИ
    ═══════════════════════════════════════════════════════════════════════ -->

    <!-- Транзакция -->
    <div v-if="showTxModal" class="modal-overlay" @click.self="showTxModal = false">
        <div class="modal">
            <div class="modal-header">
                <h2>Добавить транзакцию</h2>
                <button class="modal-close" @click="showTxModal = false">✕</button>
            </div>

            <div class="form-group">
                <label>Тип</label>
                <select v-model="txForm.type">
                    <option value="income">Доход</option>
                    <option value="expense">Расход</option>
                </select>
            </div>
            <div class="form-group" :class="{ err: txErrors.amount }">
                <label>Сумма (₽) *</label>
                <input v-model="txForm.amount" type="number" placeholder="50000" />
                <span v-if="txErrors.amount" class="err-msg">{{ txErrors.amount }}</span>
            </div>
            <div class="form-group" :class="{ err: txErrors.category }">
                <label>Категория *</label>
                <input v-model="txForm.category" placeholder="Материалы, Аренда, Услуги…" />
                <span v-if="txErrors.category" class="err-msg">{{ txErrors.category }}</span>
            </div>
            <div class="form-group">
                <label>Описание</label>
                <input v-model="txForm.description" placeholder="Дополнительная информация" />
            </div>
            <div class="form-group">
                <label>Проект (необязательно)</label>
                <select v-model="txForm.project_id">
                    <option :value="null">Без проекта</option>
                    <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
            </div>
            <div class="form-group" :class="{ err: txErrors.date }">
                <label>Дата *</label>
                <input v-model="txForm.date" type="date" />
                <span v-if="txErrors.date" class="err-msg">{{ txErrors.date }}</span>
            </div>

            <div class="modal-footer">
                <button class="btn-cancel" @click="showTxModal = false">Отмена</button>
                <button class="btn-primary" @click="addTransaction">Добавить</button>
            </div>
        </div>
    </div>

    <!-- Зарплата -->
    <div v-if="showSalModal" class="modal-overlay" @click.self="showSalModal = false">
        <div class="modal">
            <div class="modal-header">
                <h2>Добавить зарплату</h2>
                <button class="modal-close" @click="showSalModal = false">✕</button>
            </div>

            <div class="form-group" :class="{ err: salErrors.employee }">
                <label>Сотрудник *</label>
                <input v-model="salForm.employee" placeholder="Иванов Иван" />
                <span v-if="salErrors.employee" class="err-msg">{{ salErrors.employee }}</span>
            </div>
            <div class="form-group" :class="{ err: salErrors.amount }">
                <label>Сумма (₽) *</label>
                <input v-model="salForm.amount" type="number" placeholder="80000" />
                <span v-if="salErrors.amount" class="err-msg">{{ salErrors.amount }}</span>
            </div>
            <div class="form-group" :class="{ err: salErrors.month }">
                <label>Месяц *</label>
                <input v-model="salForm.month" type="month" />
                <span v-if="salErrors.month" class="err-msg">{{ salErrors.month }}</span>
            </div>
            <div class="form-group">
                <label>Статус</label>
                <select v-model="salForm.status">
                    <option>Не выплачена</option>
                    <option>Выплачена</option>
                </select>
            </div>

            <div class="modal-footer">
                <button class="btn-cancel" @click="showSalModal = false">Отмена</button>
                <button class="btn-primary" @click="addSalary">Добавить</button>
            </div>
        </div>
    </div>

    <!-- Бюджет -->
    <div v-if="showBudgetModal" class="modal-overlay" @click.self="showBudgetModal = false">
        <div class="modal">
            <div class="modal-header">
                <h2>Бюджет проекта</h2>
                <button class="modal-close" @click="showBudgetModal = false">✕</button>
            </div>
            <p class="modal-hint">
                Фактические расходы считаются автоматически из расходных транзакций и актов КС-2 по проекту.
            </p>

            <div class="form-group" :class="{ err: budgetErrors.project }">
                <label>Проект *</label>
                <select v-model="budgetForm.project_id">
                    <option :value="null">Выберите проект</option>
                    <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
                <span v-if="budgetErrors.project" class="err-msg">{{ budgetErrors.project }}</span>
            </div>
            <div class="form-group" :class="{ err: budgetErrors.planned }">
                <label>Плановый бюджет (₽) *</label>
                <input v-model="budgetForm.planned" type="number" placeholder="5000000" />
                <span v-if="budgetErrors.planned" class="err-msg">{{ budgetErrors.planned }}</span>
            </div>

            <div class="modal-footer">
                <button class="btn-cancel" @click="showBudgetModal = false">Отмена</button>
                <button class="btn-primary" @click="saveBudget">Сохранить</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>
/* ── Layout ──────────────────────────────────────────────────────────────── */
.acc-page {
    padding: 28px 32px;
    max-width: 1400px;
    margin: 0 auto;
}

.page-title {
    margin: 0 0 24px;
    color: var(--c-text);
}

/* ── Toasts ──────────────────────────────────────────────────────────────── */
.toasts {
    position: fixed; top: 20px; right: 20px; z-index: 1000;
    display: flex; flex-direction: column; gap: 10px;
}
.toast {
    padding: 12px 18px; border-radius: 12px; color: white;
    font-size: 14px; animation: slide-in 0.3s ease;
}
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }
@keyframes slide-in {
    from { opacity: 0; transform: translateX(30px); }
    to   { opacity: 1; transform: translateX(0); }
}

/* ── Summary cards ───────────────────────────────────────────────────────── */
.summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 14px;
    margin-bottom: 26px;
}

.sum-card {
    background: var(--c-bg);
    border-radius: 18px;
    padding: 20px 16px;
    text-align: center;
    box-shadow: 0 2px 12px rgba(0,0,0,0.07);
    display: flex; flex-direction: column; align-items: center; gap: 7px;
    border-top: 4px solid transparent;
}

.sum-card.income      { border-color: #22c55e; }
.sum-card.expense     { border-color: #ef4444; }
.sum-card.balance-pos { border-color: #4f46e5; }
.sum-card.balance-neg { border-color: #f59e0b; }
.sum-card.salary      { border-color: #0ea5e9; }
.sum-card.ks2         { border-color: #8b5cf6; }
.sum-card.ks3         { border-color: #10b981; }
.sum-card.contracts   { border-color: #f59e0b; }

.sum-icon  { font-size: 26px; }
.sum-val   { font-size: 18px; font-weight: 800; color: var(--c-text); }
.sum-label { font-size: 12px; color: var(--c-text-soft, #94a3b8); line-height: 1.3; }

/* ── Tabs ────────────────────────────────────────────────────────────────── */
.tabs {
    display: flex; gap: 6px; margin-bottom: 22px; flex-wrap: wrap;
}

.tab-btn {
    padding: 9px 18px;
    border: 2px solid var(--c-border, #e2e8f0);
    border-radius: 12px;
    background: var(--c-bg);
    color: var(--c-text-soft, #64748b);
    cursor: pointer;
    font-size: var(--font-sm);
    font-weight: 500;
    transition: all 0.18s;
    white-space: nowrap;
}

.tab-btn:hover { border-color: #0ea5e9; color: #0ea5e9; }
.tab-btn.active { background: #0ea5e9; color: white; border-color: #0ea5e9; }

/* ── Section ─────────────────────────────────────────────────────────────── */
.section {
    background: var(--c-bg);
    border-radius: 20px;
    padding: 28px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.07);
}

.section-header {
    display: flex; justify-content: space-between;
    align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;
}
.section-header h2 { margin: 0; color: var(--c-text); }

/* ── Skeleton ────────────────────────────────────────────────────────────── */
.skeleton-list { display: flex; flex-direction: column; gap: 10px; }
.skeleton-row {
    height: 54px; border-radius: 12px;
    background: linear-gradient(90deg, var(--c-bg-secondary, #f1f5f9) 25%, var(--c-border, #e2e8f0) 50%, var(--c-bg-secondary, #f1f5f9) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.empty { text-align: center; padding: 40px; color: var(--c-text-soft, #cbd5e1); }

/* ── Filters ─────────────────────────────────────────────────────────────── */
.filter-row {
    display: flex; gap: 12px; align-items: center;
    margin-bottom: 16px; flex-wrap: wrap;
}

.search-input {
    padding: 9px 14px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px;
    background: var(--c-bg);
    color: var(--c-text);
    font-size: var(--font-base);
    width: 300px;
}

.type-filter {
    display: flex; gap: 4px;
    background: var(--c-bg-secondary, #f1f5f9);
    border-radius: 10px;
    padding: 3px;
}

.type-filter button {
    padding: 6px 14px;
    border: none; border-radius: 8px;
    background: transparent;
    color: var(--c-text-soft, #64748b);
    cursor: pointer;
    font-size: var(--font-sm);
    font-weight: 500;
    transition: background 0.15s, color 0.15s;
}

.type-filter button.active {
    background: var(--c-bg);
    color: var(--c-text);
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

/* ── Transactions ────────────────────────────────────────────────────────── */
.tx-list { display: flex; flex-direction: column; gap: 7px; }

.tx-row {
    display: flex; align-items: center; gap: 14px;
    padding: 12px 16px;
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 12px;
    transition: background 0.15s;
}
.tx-row:hover { background: var(--c-bg-hover, #f1f5f9); }

.tx-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.tx-dot.income  { background: #22c55e; }
.tx-dot.expense { background: #ef4444; }

.tx-info { flex: 1; min-width: 0; }
.tx-cat  { font-size: var(--font-base); font-weight: 600; color: var(--c-text); }
.tx-desc { font-size: var(--font-sm); color: var(--c-text-soft, #94a3b8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tx-project { color: var(--c-text-soft, #64748b); }

.tx-date { font-size: var(--font-sm); color: var(--c-text-soft, #94a3b8); white-space: nowrap; }

.tx-amount { font-size: var(--font-base); font-weight: 700; white-space: nowrap; }
.tx-amount.income  { color: #16a34a; }
.tx-amount.expense { color: #dc2626; }

.tx-footer {
    display: flex; gap: 24px; flex-wrap: wrap;
    margin-top: 16px; padding-top: 14px;
    border-top: 1px solid var(--c-border, #e2e8f0);
    font-size: var(--font-sm); color: var(--c-text-soft, #64748b);
}

/* ── Salaries ────────────────────────────────────────────────────────────── */
.sal-total { font-size: var(--font-sm); color: var(--c-text-soft); margin-bottom: 14px; }

.sal-list { display: flex; flex-direction: column; gap: 8px; }
.sal-row {
    display: flex; align-items: center; gap: 14px;
    padding: 12px 16px;
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 12px;
}

.sal-avatar {
    width: 38px; height: 38px; border-radius: 50%;
    background: #4f46e5; color: white;
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 15px; flex-shrink: 0;
}

.sal-info { flex: 1; }
.sal-name  { font-size: var(--font-base); font-weight: 600; color: var(--c-text); }
.sal-month { font-size: var(--font-sm); color: var(--c-text-soft, #94a3b8); }
.sal-amount { font-size: var(--font-base); font-weight: 700; color: var(--c-text); white-space: nowrap; }

.status-btn {
    padding: 5px 13px; border: none; border-radius: 20px;
    font-size: 12px; font-weight: 600; cursor: pointer; transition: opacity 0.2s;
    white-space: nowrap;
}
.status-btn.paid   { background: #dcfce7; color: #16a34a; }
.status-btn.unpaid { background: #fee2e2; color: #dc2626; }
.status-btn:hover  { opacity: 0.8; }

/* ── Budgets ─────────────────────────────────────────────────────────────── */
.budget-list {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px;
}

.budget-card {
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 16px; padding: 20px;
    display: flex; flex-direction: column; gap: 14px;
    border: 1px solid var(--c-border, #e2e8f0);
}

.budget-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.budget-top h3 { margin: 0; font-size: 15px; color: var(--c-text); }
.budget-top-right { display: flex; align-items: center; gap: 6px; }

.budget-status { font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
.budget-status.ok   { background: #dcfce7; color: #16a34a; }
.budget-status.over { background: #fee2e2; color: #dc2626; }

.budget-bars { display: flex; flex-direction: column; gap: 8px; }
.budget-bar-row { display: flex; align-items: center; gap: 8px; }

.bar-label { font-size: 12px; color: var(--c-text-soft, #64748b); width: 80px; flex-shrink: 0; }
.bar-track { flex: 1; height: 8px; background: var(--c-border, #e2e8f0); border-radius: 999px; overflow: hidden; }
.bar-fill  { height: 100%; border-radius: 999px; transition: width 0.5s; }
.plan-fill { background: #4f46e5; }
.tx-fill   { background: #22c55e; }
.ks2-fill  { background: #8b5cf6; }
.over-fill { background: #ef4444; }
.bar-val   { font-size: 12px; font-weight: 600; min-width: 90px; text-align: right; color: var(--c-text); }

.budget-summary-row {
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;
    font-size: var(--font-sm); color: var(--c-text-soft, #64748b);
    border-top: 1px solid var(--c-border, #e2e8f0); padding-top: 10px;
}

/* ── Table (contracts / projects) ────────────────────────────────────────── */
.table-wrap {
    overflow-x: auto;
    border-radius: 14px;
    border: 1px solid var(--c-border, #e2e8f0);
}

.data-table {
    width: 100%; border-collapse: collapse;
    background: var(--c-bg);
}

.data-table thead th {
    background: var(--c-bg-secondary, #f8fafc);
    padding: 10px 14px;
    text-align: left;
    font-size: var(--font-sm);
    color: var(--c-text-soft, #64748b);
    font-weight: 600;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    white-space: nowrap;
}

.data-table tbody td {
    padding: 10px 14px;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    color: var(--c-text);
    font-size: var(--font-base);
}

.data-table tbody tr:last-child td { border-bottom: none; }
.data-table tbody tr:hover { background: var(--c-bg-hover, #f8fafc); }

.data-table tfoot td {
    padding: 10px 14px;
    border-top: 2px solid var(--c-border, #e2e8f0);
    font-weight: 600; font-size: var(--font-sm);
}

.num-col    { text-align: right; }
.foot-label { text-align: right; color: var(--c-text-soft); }
.foot-total { color: var(--c-text); }

.ct-status { font-weight: 600; }
.ct-active { color: #16a34a; }
.ct-done   { color: #0369a1; }
.ct-cancel { color: #dc2626; }

/* ── Report ──────────────────────────────────────────────────────────────── */
.report-hint  { font-size: var(--font-sm); color: var(--c-text-soft, #94a3b8); margin: -8px 0 16px; }
.report-total { font-size: var(--font-sm); color: var(--c-text-soft); margin-bottom: 16px; }
.report-list  { display: flex; flex-direction: column; gap: 10px; }

.report-row { display: flex; align-items: center; gap: 14px; }
.report-cat { min-width: 150px; font-size: var(--font-sm); font-weight: 500; color: var(--c-text); }
.report-bar-wrap { flex: 1; display: flex; align-items: center; gap: 8px; }
.report-pct { font-size: 12px; color: var(--c-text-soft, #94a3b8); min-width: 42px; }
.report-val { font-size: var(--font-sm); font-weight: 700; min-width: 120px; text-align: right; color: var(--c-text); }

/* ── Colors ──────────────────────────────────────────────────────────────── */
.clr-income  { color: #16a34a; }
.clr-expense { color: #dc2626; }

/* ── Buttons ─────────────────────────────────────────────────────────────── */
.btn-primary {
    padding: 10px 18px; border: none; border-radius: 10px;
    background: #0ea5e9; color: white; cursor: pointer;
    font-size: var(--font-base); font-weight: 600;
    transition: opacity 0.2s; white-space: nowrap;
}
.btn-primary:hover { opacity: 0.85; }

.btn-cancel {
    padding: 10px 18px; border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px; background: var(--c-bg-secondary, #f1f5f9);
    color: var(--c-text-soft, #64748b); cursor: pointer;
    font-size: var(--font-base);
}

.btn-del {
    padding: 5px 9px; background: transparent; border: none;
    color: #ef4444; border-radius: 7px; cursor: pointer; font-size: 13px;
    transition: background 0.15s;
}
.btn-del:hover { background: #fee2e2; }

/* ── Modal ───────────────────────────────────────────────────────────────── */
.modal-overlay {
    position: fixed; inset: 0; background: rgba(0,0,0,0.45);
    z-index: 100; display: flex; align-items: center; justify-content: center;
    padding: 24px 16px;
}

.modal {
    background: var(--c-bg); border-radius: 18px;
    width: 100%; max-width: 480px;
    display: flex; flex-direction: column; gap: 14px;
    padding: 28px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.25);
    max-height: 90vh; overflow-y: auto;
}

.modal-header {
    display: flex; justify-content: space-between; align-items: center;
}
.modal-header h2 { margin: 0; color: var(--c-text); font-size: var(--font-h2); }
.modal-close {
    background: none; border: none; font-size: 18px;
    cursor: pointer; color: var(--c-text-soft, #94a3b8); padding: 4px;
}

.modal-hint {
    font-size: var(--font-sm); color: var(--c-text-soft, #64748b);
    background: var(--c-bg-secondary, #f0f9ff);
    border-radius: 8px; padding: 10px 12px; margin: 0;
    border-left: 3px solid #0ea5e9;
}

.modal-footer {
    display: flex; gap: 10px; justify-content: flex-end;
    padding-top: 6px; border-top: 1px solid var(--c-border, #e2e8f0);
}

/* ── Form ────────────────────────────────────────────────────────────────── */
.form-group {
    display: flex; flex-direction: column; gap: 5px;
}

.form-group label {
    font-size: var(--font-sm); font-weight: 600;
    color: var(--c-text-soft, #64748b);
}

.form-group input,
.form-group select {
    padding: 10px 12px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px;
    background: var(--c-bg);
    color: var(--c-text);
    font-size: var(--font-base);
}

.form-group.err input,
.form-group.err select { border-color: #ef4444; }
.err-msg { font-size: 12px; color: #ef4444; }

/* ── Responsive ──────────────────────────────────────────────────────────── */
@media (max-width: 700px) {
    .acc-page     { padding: 16px; }
    .search-input { width: 100%; }
    .section      { padding: 18px; }
    .summary-grid { grid-template-columns: repeat(2, 1fr); }
    .modal        { padding: 18px; }
}
</style>
