<script setup>
import { ref, computed, onMounted } from 'vue'
import { printDocument } from '@/utils/printDocument.js'
import InnPicker from '@/components/InnPicker.vue'

// ── Auth header ──────────────────────────────────────────────────────────────
function authHeader() {
    const token = localStorage.getItem('token')
    return token ? { Authorization: `Bearer ${token}` } : {}
}

// ── Tabs ─────────────────────────────────────────────────────────────────────
const tab = ref('ks2') // 'ks2' | 'ks3'

// ── Shared data ──────────────────────────────────────────────────────────────
const projects  = ref([])
const ks2List   = ref([])
const ks3List   = ref([])
const loading   = ref(false)
const error     = ref('')

// ── Status options ────────────────────────────────────────────────────────────
const KS2_STATUSES = ['Черновик', 'На проверке', 'Утверждён', 'Отклонён']
const KS3_STATUSES = ['Черновик', 'На проверке', 'Утверждён', 'Оплачен', 'Отклонён']

const STATUS_COLORS = {
    'Черновик':    '#94a3b8',
    'На проверке': '#f59e0b',
    'Утверждён':   '#22c55e',
    'Оплачен':     '#0ea5e9',
    'Отклонён':    '#ef4444',
}

// ══════════════════════════════════════════════════════════════════════════════
//  КС-2
// ══════════════════════════════════════════════════════════════════════════════

// ── KS2 List ─────────────────────────────────────────────────────────────────
const ks2Search = ref('')
const ks2Filtered = computed(() => {
    const q = ks2Search.value.toLowerCase()
    if (!q) return ks2List.value
    return ks2List.value.filter(a =>
        a.number?.toLowerCase().includes(q) ||
        a.project_name?.toLowerCase().includes(q) ||
        a.contractor?.toLowerCase().includes(q)
    )
})

async function loadKs2() {
    const res  = await fetch('/api/ks2', { headers: authHeader() })
    ks2List.value = await res.json()
}

// ── KS2 Modal ────────────────────────────────────────────────────────────────
const showKs2Modal  = ref(false)
const ks2Saving     = ref(false)
const ks2EditId     = ref(null)
const ks2Errors     = ref({})

const emptyKs2 = () => ({
    number:           '',
    date:             new Date().toISOString().slice(0, 10),
    project_id:       '',
    contractor:       '',
    contractor_inn:   '',
    contractor_addr:  '',
    customer:         '',
    customer_inn:     '',
    customer_addr:    '',
    contract_number:  '',
    contract_date:    '',
    period_start:     '',
    period_end:       '',
    status:           'Черновик',
    notes:            '',
    items:            [],
})

// Автозаполнение из ЕГРЮЛ
function onContractorCompany(c) {
    if (!c) return
    ks2Form.value.contractor      = c.name
    ks2Form.value.contractor_inn  = c.inn  || ''
    ks2Form.value.contractor_addr = c.address || ''
}
function onCustomerCompany(c) {
    if (!c) return
    ks2Form.value.customer      = c.name
    ks2Form.value.customer_inn  = c.inn  || ''
    ks2Form.value.customer_addr = c.address || ''
}

const ks2Form = ref(emptyKs2())

// Items helpers
function addItem() {
    ks2Form.value.items.push({
        work_name:   '',
        unit:        'м²',
        unit_price:  0,
        volume_plan: null,
        volume_fact: 0,
        task_id:     null,
    })
}

function removeItem(idx) {
    ks2Form.value.items.splice(idx, 1)
}

function itemTotal(it) {
    return (parseFloat(it.unit_price) || 0) * (parseFloat(it.volume_fact) || 0)
}

const ks2Total = computed(() =>
    ks2Form.value.items.reduce((s, it) => s + itemTotal(it), 0)
)

// Load tasks for selected project → fill items
const tasksLoading = ref(false)
async function loadFromTasks() {
    if (!ks2Form.value.project_id) return
    tasksLoading.value = true
    try {
        const res = await fetch(
            `/api/tasks?project_id=${ks2Form.value.project_id}`,
            { headers: authHeader() }
        )
        const tasks = await res.json()
        const newItems = tasks.map(t => ({
            work_name:   t.title || t.name || '—',
            unit:        t.unit  || 'ед.',
            unit_price:  parseFloat(t.unit_price) || 0,
            volume_plan: parseFloat(t.volume)     || null,
            volume_fact: parseFloat(t.volume)     || 0,
            task_id:     t.id,
        }))
        ks2Form.value.items = [...ks2Form.value.items, ...newItems]
    } finally {
        tasksLoading.value = false
    }
}

function openKs2Create() {
    ks2EditId.value  = null
    ks2Form.value    = emptyKs2()
    ks2Errors.value  = {}
    showKs2Modal.value = true
}

async function openKs2Edit(act) {
    ks2EditId.value  = act.id
    ks2Errors.value  = {}
    showKs2Modal.value = true

    const res  = await fetch(`/api/ks2/${act.id}`, { headers: authHeader() })
    const data = await res.json()

    ks2Form.value = {
        number:          data.number          || '',
        date:            data.date?.slice(0, 10) || '',
        project_id:      data.project_id      || '',
        contractor:      data.contractor      || '',
        customer:        data.customer        || '',
        contract_number: data.contract_number || '',
        contract_date:   data.contract_date?.slice(0, 10) || '',
        period_start:    data.period_start?.slice(0, 10)  || '',
        period_end:      data.period_end?.slice(0, 10)    || '',
        status:          data.status          || 'Черновик',
        notes:           data.notes           || '',
        items:           (data.items || []).map(it => ({
            work_name:   it.work_name,
            unit:        it.unit,
            unit_price:  parseFloat(it.unit_price),
            volume_plan: it.volume_plan != null ? parseFloat(it.volume_plan) : null,
            volume_fact: parseFloat(it.volume_fact),
            task_id:     it.task_id || null,
        })),
    }
}

function validateKs2() {
    const e = {}
    if (!ks2Form.value.number.trim()) e.number = 'Обязательное поле'
    if (!ks2Form.value.date)          e.date   = 'Обязательное поле'
    ks2Errors.value = e
    return Object.keys(e).length === 0
}

async function saveKs2() {
    if (!validateKs2()) return
    ks2Saving.value = true
    try {
        const method = ks2EditId.value ? 'PUT' : 'POST'
        const url    = ks2EditId.value ? `/api/ks2/${ks2EditId.value}` : '/api/ks2'
        const res = await fetch(url, {
            method,
            headers: { ...authHeader(), 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...ks2Form.value,
                project_id:  ks2Form.value.project_id  || null,
                contract_date: ks2Form.value.contract_date || null,
                period_start:  ks2Form.value.period_start  || null,
                period_end:    ks2Form.value.period_end    || null,
            }),
        })
        const data = await res.json()
        if (!res.ok) { error.value = data.error || 'Ошибка сохранения'; return }
        showKs2Modal.value = false
        await loadKs2()
    } finally {
        ks2Saving.value = false
    }
}

async function deleteKs2(id) {
    if (!confirm('Удалить КС-2?')) return
    await fetch(`/api/ks2/${id}`, { method: 'DELETE', headers: authHeader() })
    await loadKs2()
}

// Print KS2
async function printKs2(act) {
    const res  = await fetch(`/api/ks2/${act.id}`, { headers: authHeader() })
    const data = await res.json()
    printDocument('ks2', data)
}

// ══════════════════════════════════════════════════════════════════════════════
//  КС-3
// ══════════════════════════════════════════════════════════════════════════════

const ks3Search   = ref('')
const ks3Filtered = computed(() => {
    const q = ks3Search.value.toLowerCase()
    if (!q) return ks3List.value
    return ks3List.value.filter(a =>
        a.number?.toLowerCase().includes(q) ||
        a.project_name?.toLowerCase().includes(q) ||
        a.contractor?.toLowerCase().includes(q)
    )
})

async function loadKs3() {
    const res = await fetch('/api/ks3', { headers: authHeader() })
    ks3List.value = await res.json()
}

// ── KS3 Modal ────────────────────────────────────────────────────────────────
const showKs3Modal  = ref(false)
const ks3Saving     = ref(false)
const ks3Errors     = ref({})

// Filtered KS2 acts for KS3 creation (by selected project)
const availableKs2  = computed(() =>
    ks3Form.value.project_id
        ? ks2List.value.filter(a => String(a.project_id) === String(ks3Form.value.project_id))
        : ks2List.value
)

const emptyKs3 = () => ({
    number:          '',
    date:            new Date().toISOString().slice(0, 10),
    project_id:      '',
    contractor:      '',
    customer:        '',
    contract_number: '',
    period_start:    '',
    period_end:      '',
    status:          'Черновик',
    ks2_ids:         [],
})

const ks3Form = ref(emptyKs3())

const ks3SelectedTotal = computed(() =>
    ks2List.value
        .filter(a => ks3Form.value.ks2_ids.includes(a.id))
        .reduce((s, a) => s + (parseFloat(a.total_amount) || 0), 0)
)

function toggleKs2(id) {
    const idx = ks3Form.value.ks2_ids.indexOf(id)
    if (idx === -1) ks3Form.value.ks2_ids.push(id)
    else            ks3Form.value.ks2_ids.splice(idx, 1)
}

function openKs3Create() {
    ks3Form.value   = emptyKs3()
    ks3Errors.value = {}
    showKs3Modal.value = true
}

function validateKs3() {
    const e = {}
    if (!ks3Form.value.number.trim()) e.number = 'Обязательное поле'
    if (!ks3Form.value.date)          e.date   = 'Обязательное поле'
    ks3Errors.value = e
    return Object.keys(e).length === 0
}

async function saveKs3() {
    if (!validateKs3()) return
    ks3Saving.value = true
    try {
        const res = await fetch('/api/ks3', {
            method:  'POST',
            headers: { ...authHeader(), 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...ks3Form.value,
                project_id:   ks3Form.value.project_id   || null,
                period_start: ks3Form.value.period_start  || null,
                period_end:   ks3Form.value.period_end    || null,
            }),
        })
        const data = await res.json()
        if (!res.ok) { error.value = data.error || 'Ошибка сохранения'; return }
        showKs3Modal.value = false
        await loadKs3()
    } finally {
        ks3Saving.value = false
    }
}

// Update KS3 status inline
async function setKs3Status(id, status) {
    await fetch(`/api/ks3/${id}/status`, {
        method:  'PUT',
        headers: { ...authHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
    })
    await loadKs3()
}

async function deleteKs3(id) {
    if (!confirm('Удалить КС-3?')) return
    await fetch(`/api/ks3/${id}`, { method: 'DELETE', headers: authHeader() })
    await loadKs3()
}

// Print KS3
async function printKs3(act) {
    // Enrich with ks2_acts from the list (already loaded)
    printDocument('ks3', act)
}

// ── Formatters ────────────────────────────────────────────────────────────────
function fmt(n) {
    return Number(n || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

// ── Init ─────────────────────────────────────────────────────────────────────
onMounted(async () => {
    loading.value = true
    try {
        const [pRes] = await Promise.all([
            fetch('/api/projects', { headers: authHeader() }),
        ])
        projects.value = await pRes.json()
        await Promise.all([loadKs2(), loadKs3()])
    } catch (e) {
        error.value = 'Ошибка загрузки данных'
    } finally {
        loading.value = false
    }
})
</script>

<template>
<div class="ks-page">

    <!-- ── Page header ─────────────────────────────────────────────────── -->
    <div class="page-header">
        <h1>КС-2 / КС-3</h1>
        <div class="top-right">
            <button v-if="tab === 'ks2'" class="btn-primary" @click="openKs2Create">
                + Создать КС-2
            </button>
            <button v-else class="btn-primary" @click="openKs3Create">
                + Создать КС-3
            </button>
        </div>
    </div>

    <p v-if="error" class="global-error">{{ error }}</p>

    <!-- ── Tabs ────────────────────────────────────────────────────────── -->
    <div class="tabs">
        <button :class="{ active: tab === 'ks2' }" @click="tab = 'ks2'">
            📋 КС-2 — Акты приёмки
        </button>
        <button :class="{ active: tab === 'ks3' }" @click="tab = 'ks3'">
            📄 КС-3 — Справки о стоимости
        </button>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         КС-2 TAB
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="tab === 'ks2'">
        <div class="search-row">
            <input v-model="ks2Search" placeholder="Поиск по №, объекту, подрядчику…" class="search-input" />
        </div>

        <div v-if="loading" class="loading">Загрузка…</div>
        <div v-else-if="ks2Filtered.length === 0" class="empty">Актов КС-2 нет</div>

        <div v-else class="table-wrap">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>№ акта</th>
                        <th>Дата</th>
                        <th>Объект</th>
                        <th>Подрядчик</th>
                        <th>Период</th>
                        <th>Позиций</th>
                        <th class="num-col">Сумма, ₽</th>
                        <th>Статус</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="act in ks2Filtered" :key="act.id">
                        <td class="mono">{{ act.number }}</td>
                        <td>{{ fmtDate(act.date) }}</td>
                        <td>{{ act.project_name || '—' }}</td>
                        <td>{{ act.contractor || '—' }}</td>
                        <td class="period-cell">
                            <span v-if="act.period_start">{{ fmtDate(act.period_start) }}</span>
                            <span v-if="act.period_start && act.period_end"> – </span>
                            <span v-if="act.period_end">{{ fmtDate(act.period_end) }}</span>
                            <span v-if="!act.period_start && !act.period_end">—</span>
                        </td>
                        <td class="center">{{ act.items_count || 0 }}</td>
                        <td class="num-col">{{ fmt(act.total_amount) }}</td>
                        <td>
                            <span class="status-chip" :style="{ background: STATUS_COLORS[act.status] || '#94a3b8' }">
                                {{ act.status }}
                            </span>
                        </td>
                        <td class="actions-cell">
                            <button class="btn-icon" title="Печать" @click="printKs2(act)">🖨️</button>
                            <button class="btn-icon" title="Редактировать" @click="openKs2Edit(act)">✏️</button>
                            <button class="btn-icon btn-danger" title="Удалить" @click="deleteKs2(act.id)">🗑️</button>
                        </td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="6" class="foot-label">Итого по фильтру:</td>
                        <td class="num-col foot-total">
                            {{ fmt(ks2Filtered.reduce((s,a) => s + (parseFloat(a.total_amount)||0), 0)) }}
                        </td>
                        <td colspan="2"></td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         КС-3 TAB
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="tab === 'ks3'">
        <div class="search-row">
            <input v-model="ks3Search" placeholder="Поиск по №, объекту, подрядчику…" class="search-input" />
        </div>

        <div v-if="loading" class="loading">Загрузка…</div>
        <div v-else-if="ks3Filtered.length === 0" class="empty">Справок КС-3 нет</div>

        <div v-else class="table-wrap">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>№ справки</th>
                        <th>Дата</th>
                        <th>Объект</th>
                        <th>Подрядчик</th>
                        <th>Период</th>
                        <th>КС-2</th>
                        <th class="num-col">Сумма, ₽</th>
                        <th>Статус</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="act in ks3Filtered" :key="act.id">
                        <td class="mono">{{ act.number }}</td>
                        <td>{{ fmtDate(act.date) }}</td>
                        <td>{{ act.project_name || '—' }}</td>
                        <td>{{ act.contractor || '—' }}</td>
                        <td class="period-cell">
                            <span v-if="act.period_start">{{ fmtDate(act.period_start) }}</span>
                            <span v-if="act.period_start && act.period_end"> – </span>
                            <span v-if="act.period_end">{{ fmtDate(act.period_end) }}</span>
                            <span v-if="!act.period_start && !act.period_end">—</span>
                        </td>
                        <td class="center">
                            <span v-if="act.ks2_acts && act.ks2_acts.length" class="ks2-pills">
                                <span v-for="k in act.ks2_acts" :key="k.id" class="ks2-pill">
                                    {{ k.number }}
                                </span>
                            </span>
                            <span v-else>—</span>
                        </td>
                        <td class="num-col">{{ fmt(act.total_amount) }}</td>
                        <td>
                            <select
                                class="status-select"
                                :value="act.status"
                                :style="{ color: STATUS_COLORS[act.status] || '#94a3b8' }"
                                @change="setKs3Status(act.id, $event.target.value)"
                            >
                                <option v-for="s in KS3_STATUSES" :key="s" :value="s">{{ s }}</option>
                            </select>
                        </td>
                        <td class="actions-cell">
                            <button class="btn-icon" title="Печать" @click="printKs3(act)">🖨️</button>
                            <button class="btn-icon btn-danger" title="Удалить" @click="deleteKs3(act.id)">🗑️</button>
                        </td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="6" class="foot-label">Итого по фильтру:</td>
                        <td class="num-col foot-total">
                            {{ fmt(ks3Filtered.reduce((s,a) => s + (parseFloat(a.total_amount)||0), 0)) }}
                        </td>
                        <td colspan="2"></td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         КС-2 MODAL
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="showKs2Modal" class="modal-overlay" @click.self="showKs2Modal = false">
        <div class="modal modal--wide">
            <div class="modal-header">
                <h2>{{ ks2EditId ? 'Редактировать КС-2' : 'Создать КС-2' }}</h2>
                <button class="modal-close" @click="showKs2Modal = false">✕</button>
            </div>

            <!-- Header fields -->
            <div class="form-grid">
                <div class="form-group" :class="{ error: ks2Errors.number }">
                    <label>Номер акта *</label>
                    <input v-model="ks2Form.number" placeholder="№ 1" />
                    <span v-if="ks2Errors.number" class="err-msg">{{ ks2Errors.number }}</span>
                </div>
                <div class="form-group" :class="{ error: ks2Errors.date }">
                    <label>Дата *</label>
                    <input v-model="ks2Form.date" type="date" />
                    <span v-if="ks2Errors.date" class="err-msg">{{ ks2Errors.date }}</span>
                </div>
                <div class="form-group">
                    <label>Объект</label>
                    <select v-model="ks2Form.project_id">
                        <option value="">— не выбран —</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Статус</label>
                    <select v-model="ks2Form.status">
                        <option v-for="s in KS2_STATUSES" :key="s" :value="s">{{ s }}</option>
                    </select>
                </div>
                <div class="form-group form-group--full">
                    <label>Подрядчик <span class="egrul-hint">— поиск по ЕГРЮЛ</span></label>
                    <InnPicker
                        v-model="ks2Form.contractor"
                        placeholder="ИНН или название подрядчика…"
                        @company="onContractorCompany"
                    />
                    <div v-if="ks2Form.contractor_inn" class="inn-filled">
                        ИНН {{ ks2Form.contractor_inn }}
                        <span v-if="ks2Form.contractor_addr"> · {{ ks2Form.contractor_addr }}</span>
                    </div>
                </div>
                <div class="form-group form-group--full">
                    <label>Заказчик <span class="egrul-hint">— поиск по ЕГРЮЛ</span></label>
                    <InnPicker
                        v-model="ks2Form.customer"
                        placeholder="ИНН или название заказчика…"
                        @company="onCustomerCompany"
                    />
                    <div v-if="ks2Form.customer_inn" class="inn-filled">
                        ИНН {{ ks2Form.customer_inn }}
                        <span v-if="ks2Form.customer_addr"> · {{ ks2Form.customer_addr }}</span>
                    </div>
                </div>
                <div class="form-group">
                    <label>№ договора</label>
                    <input v-model="ks2Form.contract_number" placeholder="2024/01" />
                </div>
                <div class="form-group">
                    <label>Дата договора</label>
                    <input v-model="ks2Form.contract_date" type="date" />
                </div>
                <div class="form-group">
                    <label>Период с</label>
                    <input v-model="ks2Form.period_start" type="date" />
                </div>
                <div class="form-group">
                    <label>Период по</label>
                    <input v-model="ks2Form.period_end" type="date" />
                </div>
                <div class="form-group form-group--full">
                    <label>Примечания</label>
                    <textarea v-model="ks2Form.notes" rows="2" placeholder="Дополнительная информация…"></textarea>
                </div>
            </div>

            <!-- Items table -->
            <div class="items-section">
                <div class="items-header">
                    <h3>Перечень работ ({{ ks2Form.items.length }})</h3>
                    <div class="items-actions">
                        <button
                            class="btn-secondary"
                            :disabled="!ks2Form.project_id || tasksLoading"
                            title="Добавить работы из задач проекта"
                            @click="loadFromTasks"
                        >
                            {{ tasksLoading ? 'Загрузка…' : '📥 Из задач проекта' }}
                        </button>
                        <button class="btn-secondary" @click="addItem">+ Добавить строку</button>
                    </div>
                </div>

                <div v-if="ks2Form.items.length === 0" class="items-empty">
                    Нет позиций. Добавьте строки вручную или загрузите из задач.
                </div>
                <div v-else class="items-table-wrap">
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th class="narrow">№</th>
                                <th>Наименование работ</th>
                                <th class="short">Ед.</th>
                                <th class="short">Цена, ₽</th>
                                <th class="short">Объём план</th>
                                <th class="short">Объём факт</th>
                                <th class="short">Сумма, ₽</th>
                                <th class="narrow"></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(it, idx) in ks2Form.items" :key="idx">
                                <td class="narrow center">{{ idx + 1 }}</td>
                                <td>
                                    <input
                                        v-model="it.work_name"
                                        class="cell-input"
                                        placeholder="Наименование…"
                                    />
                                </td>
                                <td class="short">
                                    <input
                                        v-model="it.unit"
                                        class="cell-input"
                                        placeholder="м²"
                                    />
                                </td>
                                <td class="short">
                                    <input
                                        v-model.number="it.unit_price"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        class="cell-input num-input"
                                    />
                                </td>
                                <td class="short">
                                    <input
                                        v-model.number="it.volume_plan"
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        class="cell-input num-input"
                                        placeholder="—"
                                    />
                                </td>
                                <td class="short">
                                    <input
                                        v-model.number="it.volume_fact"
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        class="cell-input num-input"
                                    />
                                </td>
                                <td class="short num-cell">{{ fmt(itemTotal(it)) }}</td>
                                <td class="narrow center">
                                    <button class="btn-icon btn-danger" @click="removeItem(idx)">✕</button>
                                </td>
                            </tr>
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="6" class="foot-label">Итого:</td>
                                <td class="foot-total num-cell">{{ fmt(ks2Total) }}</td>
                                <td></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            <div class="modal-footer">
                <button class="btn-cancel" @click="showKs2Modal = false">Отмена</button>
                <button class="btn-primary" :disabled="ks2Saving" @click="saveKs2">
                    {{ ks2Saving ? 'Сохранение…' : 'Сохранить' }}
                </button>
            </div>
        </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════
         КС-3 MODAL
    ═══════════════════════════════════════════════════════════════════════ -->
    <div v-if="showKs3Modal" class="modal-overlay" @click.self="showKs3Modal = false">
        <div class="modal modal--wide">
            <div class="modal-header">
                <h2>Создать КС-3</h2>
                <button class="modal-close" @click="showKs3Modal = false">✕</button>
            </div>

            <div class="form-grid">
                <div class="form-group" :class="{ error: ks3Errors.number }">
                    <label>Номер справки *</label>
                    <input v-model="ks3Form.number" placeholder="№ 1" />
                    <span v-if="ks3Errors.number" class="err-msg">{{ ks3Errors.number }}</span>
                </div>
                <div class="form-group" :class="{ error: ks3Errors.date }">
                    <label>Дата *</label>
                    <input v-model="ks3Form.date" type="date" />
                    <span v-if="ks3Errors.date" class="err-msg">{{ ks3Errors.date }}</span>
                </div>
                <div class="form-group">
                    <label>Объект</label>
                    <select v-model="ks3Form.project_id">
                        <option value="">— не выбран —</option>
                        <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Статус</label>
                    <select v-model="ks3Form.status">
                        <option v-for="s in KS3_STATUSES" :key="s" :value="s">{{ s }}</option>
                    </select>
                </div>
                <div class="form-group form-group--full">
                    <label>Подрядчик <span class="egrul-hint">— поиск по ЕГРЮЛ</span></label>
                    <InnPicker
                        v-model="ks3Form.contractor"
                        placeholder="ИНН или название подрядчика…"
                        @company="c => c && (ks3Form.contractor = c.name)"
                    />
                </div>
                <div class="form-group form-group--full">
                    <label>Заказчик <span class="egrul-hint">— поиск по ЕГРЮЛ</span></label>
                    <InnPicker
                        v-model="ks3Form.customer"
                        placeholder="ИНН или название заказчика…"
                        @company="c => c && (ks3Form.customer = c.name)"
                    />
                </div>
                <div class="form-group">
                    <label>№ договора</label>
                    <input v-model="ks3Form.contract_number" placeholder="2024/01" />
                </div>
                <div class="form-group">
                    <label>Период с</label>
                    <input v-model="ks3Form.period_start" type="date" />
                </div>
                <div class="form-group">
                    <label>Период по</label>
                    <input v-model="ks3Form.period_end" type="date" />
                </div>
            </div>

            <!-- KS2 selector -->
            <div class="ks2-selector">
                <div class="ks2-selector-header">
                    <h3>Включить акты КС-2</h3>
                    <span class="ks2-hint">
                        Выбрано: {{ ks3Form.ks2_ids.length }} — Сумма: {{ fmt(ks3SelectedTotal) }} ₽
                    </span>
                </div>

                <div v-if="availableKs2.length === 0" class="items-empty">
                    {{ ks3Form.project_id ? 'Нет актов КС-2 для этого объекта' : 'Выберите объект или акты появятся здесь' }}
                </div>

                <div v-else class="ks2-check-list">
                    <label
                        v-for="act in availableKs2"
                        :key="act.id"
                        class="ks2-check-item"
                        :class="{ selected: ks3Form.ks2_ids.includes(act.id) }"
                    >
                        <input
                            type="checkbox"
                            :checked="ks3Form.ks2_ids.includes(act.id)"
                            @change="toggleKs2(act.id)"
                        />
                        <span class="ks2-check-num">№ {{ act.number }}</span>
                        <span class="ks2-check-date">{{ fmtDate(act.date) }}</span>
                        <span class="ks2-check-proj">{{ act.project_name || '' }}</span>
                        <span class="ks2-check-amount">{{ fmt(act.total_amount) }} ₽</span>
                        <span class="status-chip small" :style="{ background: STATUS_COLORS[act.status] || '#94a3b8' }">
                            {{ act.status }}
                        </span>
                    </label>
                </div>
            </div>

            <div class="modal-footer">
                <button class="btn-cancel" @click="showKs3Modal = false">Отмена</button>
                <button class="btn-primary" :disabled="ks3Saving" @click="saveKs3">
                    {{ ks3Saving ? 'Сохранение…' : 'Создать КС-3' }}
                </button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>
/* ── Page layout ─────────────────────────────────────────────────────────── */
.ks-page {
    padding: 28px 32px;
    max-width: 1400px;
    margin: 0 auto;
}

.page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 20px;
}

h1 { margin: 0; color: var(--c-text); }

.global-error {
    color: #ef4444;
    background: #fef2f2;
    border: 1px solid #fca5a5;
    border-radius: 8px;
    padding: 10px 14px;
    margin-bottom: 16px;
}

/* ── Tabs ────────────────────────────────────────────────────────────────── */
.tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 20px;
    background: var(--c-bg-secondary, #f1f5f9);
    border-radius: 12px;
    padding: 4px;
    width: fit-content;
}

.tabs button {
    padding: 9px 20px;
    border: none;
    border-radius: 9px;
    background: transparent;
    color: var(--c-text-soft, #64748b);
    cursor: pointer;
    font-size: var(--font-base);
    font-weight: 500;
    transition: background 0.18s, color 0.18s;
    white-space: nowrap;
}

.tabs button.active {
    background: var(--c-bg, white);
    color: var(--c-text, #1e293b);
    box-shadow: 0 1px 4px rgba(0,0,0,0.1);
}

/* ── Search ──────────────────────────────────────────────────────────────── */
.search-row {
    margin-bottom: 14px;
}

.search-input {
    width: 340px;
    padding: 9px 14px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px;
    background: var(--c-bg, white);
    color: var(--c-text, #1e293b);
    font-size: var(--font-base);
}

/* ── Data table ──────────────────────────────────────────────────────────── */
.table-wrap {
    overflow-x: auto;
    border-radius: 14px;
    border: 1px solid var(--c-border, #e2e8f0);
}

.data-table {
    width: 100%;
    border-collapse: collapse;
    background: var(--c-bg, white);
}

.data-table thead th {
    background: var(--c-bg-secondary, #f8fafc);
    padding: 11px 14px;
    text-align: left;
    font-size: var(--font-sm);
    color: var(--c-text-soft, #64748b);
    font-weight: 600;
    white-space: nowrap;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
}

.data-table tbody td {
    padding: 10px 14px;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    color: var(--c-text, #1e293b);
    font-size: var(--font-base);
    vertical-align: middle;
}

.data-table tbody tr:last-child td { border-bottom: none; }
.data-table tbody tr:hover { background: var(--c-bg-hover, #f8fafc); }

.data-table tfoot td {
    padding: 10px 14px;
    font-weight: 600;
    color: var(--c-text-soft, #64748b);
    border-top: 2px solid var(--c-border, #e2e8f0);
    font-size: var(--font-sm);
}

.num-col      { text-align: right; }
.center       { text-align: center; }
.mono         { font-family: 'Courier New', monospace; font-size: 13px; }
.period-cell  { white-space: nowrap; font-size: var(--font-sm); }

.foot-label { text-align: right; color: var(--c-text-soft, #64748b); }
.foot-total { text-align: right; color: var(--c-text, #1e293b); }

/* ── Status ──────────────────────────────────────────────────────────────── */
.status-chip {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
    color: white;
    white-space: nowrap;
}

.status-chip.small {
    padding: 2px 7px;
    font-size: 10px;
}

.status-select {
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 8px;
    padding: 4px 8px;
    background: var(--c-bg, white);
    font-size: var(--font-sm);
    font-weight: 600;
    cursor: pointer;
}

/* ── Action buttons ──────────────────────────────────────────────────────── */
.actions-cell {
    white-space: nowrap;
}

.btn-icon {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 15px;
    padding: 4px 6px;
    border-radius: 6px;
    transition: background 0.15s;
    color: var(--c-text-soft, #64748b);
}

.btn-icon:hover { background: var(--c-bg-secondary, #f1f5f9); }
.btn-danger { color: #ef4444 !important; }

.btn-primary {
    padding: 10px 20px;
    background: #0ea5e9;
    color: white;
    border: none;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    font-size: var(--font-base);
    transition: opacity 0.2s;
    white-space: nowrap;
}

.btn-primary:hover    { opacity: 0.88; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-secondary {
    padding: 8px 16px;
    background: var(--c-bg-secondary, #f1f5f9);
    color: var(--c-text, #1e293b);
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 9px;
    cursor: pointer;
    font-size: var(--font-sm);
    font-weight: 500;
    transition: background 0.15s;
    white-space: nowrap;
}

.btn-secondary:hover    { background: var(--c-bg-hover, #e2e8f0); }
.btn-secondary:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-cancel {
    padding: 10px 20px;
    background: var(--c-bg-secondary, #f1f5f9);
    color: var(--c-text-soft, #64748b);
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px;
    cursor: pointer;
    font-size: var(--font-base);
}

/* ── KS2 pills in KS3 row ────────────────────────────────────────────────── */
.ks2-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.ks2-pill {
    display: inline-block;
    padding: 2px 8px;
    background: var(--c-bg-secondary, #e2e8f0);
    border-radius: 12px;
    font-size: 11px;
    color: var(--c-text-soft, #475569);
    white-space: nowrap;
}

/* ── States ──────────────────────────────────────────────────────────────── */
.loading, .empty {
    padding: 40px;
    text-align: center;
    color: var(--c-text-soft, #94a3b8);
    font-size: var(--font-base);
}

/* ════════════════════════════════════════════════════════════════════════════
   MODALS
═══════════════════════════════════════════════════════════════════════════ */
.modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.45);
    z-index: 100;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    overflow-y: auto;
    padding: 24px 16px;
}

.modal {
    background: var(--c-bg, white);
    border-radius: 16px;
    width: 100%;
    max-width: 780px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 28px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.25);
}

.modal--wide { max-width: 1100px; }

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.modal-header h2 {
    margin: 0;
    font-size: var(--font-h2);
    color: var(--c-text, #1e293b);
}

.modal-close {
    background: none;
    border: none;
    font-size: 18px;
    cursor: pointer;
    color: var(--c-text-soft, #94a3b8);
    line-height: 1;
    padding: 4px;
}

.modal-footer {
    display: flex;
    gap: 10px;
    justify-content: flex-end;
    padding-top: 8px;
    border-top: 1px solid var(--c-border, #e2e8f0);
}

/* ── Form grid ───────────────────────────────────────────────────────────── */
.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.form-group--full { grid-column: 1 / -1; }

.egrul-hint {
    font-size: 11px;
    font-weight: 400;
    color: #6366f1;
    margin-left: 4px;
}

.inn-filled {
    margin-top: 4px;
    font-size: 11px;
    color: var(--c-text-soft, #64748b);
    background: #f5f3ff;
    border: 1px solid #e0e7ff;
    border-radius: 7px;
    padding: 4px 10px;
}

.form-group label {
    font-size: var(--font-sm);
    font-weight: 600;
    color: var(--c-text-soft, #64748b);
}

.form-group input,
.form-group select,
.form-group textarea {
    padding: 9px 12px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 9px;
    background: var(--c-bg, white);
    color: var(--c-text, #1e293b);
    font-size: var(--font-base);
}

.form-group.error input,
.form-group.error select {
    border-color: #ef4444;
}

.err-msg {
    font-size: 12px;
    color: #ef4444;
}

/* ── Items section ───────────────────────────────────────────────────────── */
.items-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.items-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
}

.items-header h3 {
    margin: 0;
    font-size: var(--font-h3);
    color: var(--c-text, #1e293b);
}

.items-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.items-empty {
    padding: 20px;
    text-align: center;
    color: var(--c-text-soft, #94a3b8);
    background: var(--c-bg-secondary, #f8fafc);
    border-radius: 10px;
    border: 1px dashed var(--c-border, #e2e8f0);
    font-size: var(--font-sm);
}

.items-table-wrap {
    overflow-x: auto;
    border-radius: 10px;
    border: 1px solid var(--c-border, #e2e8f0);
    max-height: 380px;
    overflow-y: auto;
}

.items-table {
    width: 100%;
    border-collapse: collapse;
    background: var(--c-bg, white);
    min-width: 720px;
}

.items-table thead th {
    position: sticky;
    top: 0;
    background: var(--c-bg-secondary, #f8fafc);
    padding: 8px 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--c-text-soft, #64748b);
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    text-align: left;
    white-space: nowrap;
}

.items-table tbody td {
    padding: 5px 6px;
    border-bottom: 1px solid var(--c-border, #e2e8f0);
    vertical-align: middle;
}

.items-table tbody tr:last-child td { border-bottom: none; }

.items-table tfoot td {
    padding: 8px 10px;
    border-top: 2px solid var(--c-border, #e2e8f0);
    font-weight: 600;
    font-size: var(--font-sm);
}

.items-table .narrow { width: 36px; }
.items-table .short  { width: 100px; }

.cell-input {
    width: 100%;
    padding: 5px 7px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--c-text, #1e293b);
    font-size: var(--font-sm);
    box-sizing: border-box;
    transition: border-color 0.15s, background 0.15s;
}

.cell-input:focus {
    outline: none;
    border-color: #0ea5e9;
    background: var(--c-bg, white);
}

.num-input  { text-align: right; }
.num-cell   { text-align: right; font-size: var(--font-sm); padding-right: 10px; }

/* ── KS3 KS2 selector ───────────────────────────────────────────────────── */
.ks2-selector {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.ks2-selector-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
}

.ks2-selector-header h3 {
    margin: 0;
    font-size: var(--font-h3);
    color: var(--c-text, #1e293b);
}

.ks2-hint {
    font-size: var(--font-sm);
    font-weight: 600;
    color: #0ea5e9;
}

.ks2-check-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 280px;
    overflow-y: auto;
    padding: 2px;
}

.ks2-check-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    border: 1px solid var(--c-border, #e2e8f0);
    border-radius: 10px;
    cursor: pointer;
    background: var(--c-bg, white);
    transition: background 0.15s, border-color 0.15s;
    flex-wrap: wrap;
}

.ks2-check-item:hover   { background: var(--c-bg-hover, #f8fafc); }
.ks2-check-item.selected {
    border-color: #0ea5e9;
    background: #f0f9ff;
}

.ks2-check-item input[type="checkbox"] {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    accent-color: #0ea5e9;
    cursor: pointer;
}

.ks2-check-num    { font-weight: 700; font-size: var(--font-sm); color: var(--c-text, #1e293b); min-width: 70px; }
.ks2-check-date   { font-size: var(--font-sm); color: var(--c-text-soft, #64748b); min-width: 90px; }
.ks2-check-proj   { font-size: var(--font-sm); color: var(--c-text-soft, #64748b); flex: 1; }
.ks2-check-amount { font-size: var(--font-sm); font-weight: 600; color: var(--c-text, #1e293b); white-space: nowrap; }

/* ── Dark theme ──────────────────────────────────────────────────────────── */
html.dark .ks2-check-item.selected { background: #0c2231; border-color: #0ea5e9; }
html.dark .global-error            { background: #2d1515; border-color: #7f1d1d; }
html.dark .tabs                    { background: var(--c-bg-secondary, #1e293b); }
html.dark .tabs button.active      { background: var(--c-bg, #0f172a); }

/* ── Responsive ──────────────────────────────────────────────────────────── */
@media (max-width: 700px) {
    .ks-page      { padding: 16px; }
    .form-grid    { grid-template-columns: 1fr; }
    .search-input { width: 100%; }
    .tabs         { width: 100%; }
    .tabs button  { flex: 1; padding: 9px 8px; font-size: 13px; }
    .modal        { padding: 18px; }
}
</style>
