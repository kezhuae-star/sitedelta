<script setup>
import { ref, computed, onMounted } from 'vue'

import { API_BASE } from '@/utils/config.js'

const toasts = ref([])
const documents = ref([])
const projects = ref([])
const loading = ref(true)

// Фильтры
const filterProject = ref(null)
const filterType = ref('')
const searchQuery = ref('')

// Загрузка
const showUploadModal = ref(false)
const uploadFile = ref(null)
const uploadFileName = ref('')
const uploadForm = ref({
    name: '',
    category: 'Договор',
    project_id: null,
    description: ''
})
const uploadErrors = ref({})
const uploading = ref(false)

const CATEGORIES = [
    'Договор',
    'Разрешение',
    'Наряд',
    'Чертёж',
    'Инструктаж',
    'Акт',
    'Смета',
    'Прочее'
]

const CATEGORY_ICONS = {
    'Договор':    '📄',
    'Разрешение': '✅',
    'Наряд':      '🔧',
    'Чертёж':     '📐',
    'Инструктаж': '⚠️',
    'Акт':        '📋',
    'Смета':      '💰',
    'Прочее':     '📁',
}

function getToken() { return localStorage.getItem('token') }

function showToast(msg, type = 'success') {
    const id = Date.now()
    toasts.value.push({ id, msg, type })
    setTimeout(() => toasts.value = toasts.value.filter(t => t.id !== id), 3000)
}

// --- Загрузка списка ---
async function loadDocuments() {
    loading.value = true
    try {
        const res = await fetch(`${API_BASE}/api/documents`, {
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error('Ошибка загрузки')
        documents.value = await res.json()
    } catch (e) {
        showToast(e.message, 'error')
    } finally {
        loading.value = false
    }
}

async function loadProjects() {
    const res = await fetch(`${API_BASE}/api/projects`, {
        headers: { Authorization: `Bearer ${getToken()}` }
    })
    projects.value = await res.json()
}

// --- Выбор файла ---
function onFileChange(e) {
    const file = e.target.files[0]
    if (!file) return
    uploadFile.value = file
    uploadFileName.value = file.name
    // Автозаполняем название если пустое
    if (!uploadForm.value.name) {
        uploadForm.value.name = file.name.replace(/\.[^/.]+$/, '')
    }
}

function validateUpload() {
    const errors = {}
    if (!uploadFile.value) errors.file = 'Выберите файл'
    if (!uploadForm.value.name.trim()) errors.name = 'Введите название'
    uploadErrors.value = errors
    return !Object.keys(errors).length
}

// --- Загрузка файла на сервер ---
async function uploadDocument() {
    if (!validateUpload()) return
    uploading.value = true
    try {
        const formData = new FormData()
        formData.append('file', uploadFile.value)
        formData.append('name', uploadForm.value.name)
        formData.append('category', uploadForm.value.category)
        formData.append('description', uploadForm.value.description)
        if (uploadForm.value.project_id) {
            formData.append('project_id', uploadForm.value.project_id)
        }

        const res = await fetch(`${API_BASE}/api/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${getToken()}` },
            body: formData
        })
        if (!res.ok) throw new Error('Ошибка загрузки файла')

        showToast('Документ загружен')
        showUploadModal.value = false
        uploadFile.value = null
        uploadFileName.value = ''
        uploadForm.value = { name: '', category: 'Договор', project_id: null, description: '' }
        uploadErrors.value = {}
        loadDocuments()
    } catch (e) {
        showToast(e.message, 'error')
    } finally {
        uploading.value = false
    }
}

// --- Скачать ---
function downloadDocument(doc) {
    const url = `${API_BASE}/uploads/docs/${doc.filename}`
    const a = document.createElement('a')
    a.href = url
    a.download = doc.original_name || doc.name
    a.click()
}

// --- Удалить ---
async function deleteDocument(id) {
    if (!confirm('Удалить документ?')) return
    const backup = [...documents.value]
    documents.value = documents.value.filter(d => d.id !== id)
    try {
        const res = await fetch(`${API_BASE}/api/documents/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${getToken()}` }
        })
        if (!res.ok) throw new Error('Ошибка удаления')
        showToast('Документ удалён')
    } catch (e) {
        documents.value = backup
        showToast(e.message, 'error')
    }
}

// --- Фильтрация ---
const filteredDocuments = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    return documents.value.filter(d => {
        const matchProject  = !filterProject.value || d.project_id === filterProject.value
        const matchType     = !filterType.value    || d.category === filterType.value
        const matchSearch   = !q || d.name.toLowerCase().includes(q)
        return matchProject && matchType && matchSearch
    })
})

// Группировка по категории
const grouped = computed(() => {
    const map = {}
    for (const doc of filteredDocuments.value) {
        const cat = doc.category || 'Прочее'
        if (!map[cat]) map[cat] = []
        map[cat].push(doc)
    }
    return map
})

function formatSize(bytes) {
    if (!bytes) return '—'
    if (bytes < 1024) return bytes + ' Б'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ'
    return (bytes / (1024 * 1024)).toFixed(1) + ' МБ'
}

function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('ru-RU')
}

function fileExt(filename) {
    if (!filename) return '?'
    return filename.split('.').pop().toUpperCase()
}

function extColor(filename) {
    const ext = (filename || '').split('.').pop().toLowerCase()
    const colors = {
        pdf: '#ef4444', doc: '#2563eb', docx: '#2563eb',
        xls: '#16a34a', xlsx: '#16a34a', png: '#7c3aed',
        jpg: '#7c3aed', jpeg: '#7c3aed', dwg: '#f59e0b',
        zip: '#64748b', rar: '#64748b'
    }
    return colors[ext] || '#94a3b8'
}

onMounted(() => {
    loadDocuments()
    loadProjects()
})
</script>

<template>
<div class="docs-page">

    <!-- Toasts -->
    <div class="toasts">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.msg }}</div>
    </div>

    <!-- Шапка -->
    <div class="top-bar">
        <div>
            <h1>Документы</h1>
            <p class="subtitle">Все файлы проектов в одном месте</p>
        </div>
        <button class="upload-btn" @click="showUploadModal = true">
            ⬆️ Загрузить документ
        </button>
    </div>

    <!-- Фильтры -->
    <div class="filters">
        <input
            v-model="searchQuery"
            placeholder="Поиск по названию..."
            class="filter-input"
        />
        <select v-model="filterProject" class="filter-select">
            <option :value="null">Все объекты</option>
            <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
        <select v-model="filterType" class="filter-select">
            <option value="">Все типы</option>
            <option v-for="cat in CATEGORIES" :key="cat" :value="cat">
                {{ CATEGORY_ICONS[cat] }} {{ cat }}
            </option>
        </select>
    </div>

    <!-- Счётчик -->
    <div class="doc-count" v-if="!loading">
        Найдено: {{ filteredDocuments.length }} документов
    </div>

    <!-- Скелетон -->
    <div v-if="loading" class="skeleton-list">
        <div v-for="i in 5" :key="i" class="skeleton-row" />
    </div>

    <!-- Пустое состояние -->
    <div v-else-if="!filteredDocuments.length" class="empty">
        <div class="empty-icon">📂</div>
        <p v-if="searchQuery || filterProject || filterType">Ничего не найдено — измените фильтры</p>
        <p v-else>Документов нет. Загрузите первый!</p>
    </div>

    <!-- Документы по группам -->
    <div v-else>
        <div v-for="(docs, category) in grouped" :key="category" class="group">
            <div class="group-header">
                <span class="group-icon">{{ CATEGORY_ICONS[category] || '📁' }}</span>
                <span class="group-title">{{ category }}</span>
                <span class="group-count">{{ docs.length }}</span>
            </div>

            <div class="doc-list">
                <div v-for="doc in docs" :key="doc.id" class="doc-row">

                    <!-- Иконка типа файла -->
                    <div class="file-icon" :style="{ background: extColor(doc.filename) + '22', color: extColor(doc.filename) }">
                        {{ fileExt(doc.filename) }}
                    </div>

                    <!-- Инфо -->
                    <div class="doc-info">
                        <div class="doc-name">{{ doc.name }}</div>
                        <div class="doc-meta">
                            <span v-if="doc.project_name">🏗️ {{ doc.project_name }}</span>
                            <span>{{ formatDate(doc.created_at) }}</span>
                            <span>{{ formatSize(doc.size) }}</span>
                            <span v-if="doc.description" class="doc-desc">{{ doc.description }}</span>
                        </div>
                    </div>

                    <!-- Действия -->
                    <div class="doc-actions">
                        <button class="dl-btn" @click="downloadDocument(doc)">
                            ⬇️ Скачать
                        </button>
                        <button class="del-btn" @click="deleteDocument(doc.id)">✕</button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Модалка загрузки -->
    <div v-if="showUploadModal" class="modal" @click.self="showUploadModal = false">
        <div class="modal-content">
            <h2>Загрузить документ</h2>

            <!-- Зона загрузки файла -->
            <div class="drop-zone" @click="$refs.fileInput.click()">
                <div v-if="!uploadFileName">
                    <div class="drop-icon">📂</div>
                    <div class="drop-text">Нажмите чтобы выбрать файл</div>
                    <div class="drop-hint">PDF, DOC, DOCX, XLS, XLSX, DWG, PNG, JPG, ZIP</div>
                </div>
                <div v-else class="file-chosen">
                    <div class="file-icon-big">📄</div>
                    <div>{{ uploadFileName }}</div>
                </div>
                <input
                    ref="fileInput"
                    type="file"
                    style="display:none"
                    @change="onFileChange"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg,.png,.jpg,.jpeg,.zip,.rar"
                />
            </div>
            <span v-if="uploadErrors.file" class="field-error">{{ uploadErrors.file }}</span>

            <div class="field">
                <input
                    v-model="uploadForm.name"
                    placeholder="Название документа *"
                    :class="{ error: uploadErrors.name }"
                />
                <span v-if="uploadErrors.name" class="field-error">{{ uploadErrors.name }}</span>
            </div>

            <input v-model="uploadForm.description" placeholder="Описание (необязательно)" />

            <label class="select-label">Категория</label>
            <select v-model="uploadForm.category">
                <option v-for="cat in CATEGORIES" :key="cat" :value="cat">
                    {{ CATEGORY_ICONS[cat] }} {{ cat }}
                </option>
            </select>

            <label class="select-label">Привязать к объекту</label>
            <select v-model="uploadForm.project_id">
                <option :value="null">Без объекта</option>
                <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>

            <div class="modal-actions">
                <button @click="uploadDocument" :disabled="uploading">
                    {{ uploading ? 'Загрузка...' : '⬆️ Загрузить' }}
                </button>
                <button class="cancel" @click="showUploadModal = false">Отмена</button>
            </div>
        </div>
    </div>

</div>
</template>

<style scoped>

.docs-page { padding: 40px; }

/* Toasts */
.toasts { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; }
.toast { padding: 12px 18px; border-radius: 12px; color: white; font-size: 14px; animation: slide-in 0.3s ease; }
.toast.success { background: #22c55e; }
.toast.error   { background: #ef4444; }
@keyframes slide-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }

/* Top bar */
.top-bar {
    display: flex; justify-content: space-between; align-items: flex-start;
    margin-bottom: 24px;
}
.top-bar h1 { margin: 0 0 4px; font-size: 32px; }
.subtitle { margin: 0; color: #94a3b8; font-size: 14px; }

.upload-btn {
    padding: 12px 22px; border: none; border-radius: 14px;
    background: #4f46e5; color: white; cursor: pointer;
    font-size: 15px; font-weight: 600; transition: opacity 0.2s;
    white-space: nowrap;
}
.upload-btn:hover { opacity: 0.85; }

/* Filters */
.filters { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
.filter-input {
    flex: 1; min-width: 200px;
    padding: 12px 16px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
}
.filter-select {
    padding: 12px 16px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
    background: white; cursor: pointer;
}

.doc-count { font-size: 13px; color: #94a3b8; margin-bottom: 20px; }

/* Skeleton */
.skeleton-list { display: flex; flex-direction: column; gap: 10px; }
.skeleton-row {
    height: 60px; border-radius: 14px;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
}
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

/* Empty */
.empty { text-align: center; padding: 60px 20px; color: #cbd5e1; }
.empty-icon { font-size: 56px; margin-bottom: 12px; }

/* Groups */
.group { margin-bottom: 28px; }

.group-header {
    display: flex; align-items: center; gap: 10px;
    margin-bottom: 12px;
}
.group-icon  { font-size: 20px; }
.group-title { font-size: 16px; font-weight: 700; color: #1e293b; }
.group-count {
    background: #f1f5f9; color: #64748b;
    font-size: 12px; font-weight: 600;
    padding: 2px 10px; border-radius: 20px;
}

/* Doc rows */
.doc-list { display: flex; flex-direction: column; gap: 8px; }

.doc-row {
    display: flex; align-items: center; gap: 16px;
    background: white; padding: 16px 20px;
    border-radius: 16px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.05);
    transition: box-shadow 0.2s;
}
.doc-row:hover { box-shadow: 0 4px 20px rgba(0,0,0,0.1); }

.file-icon {
    width: 48px; height: 48px; border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px; font-weight: 800;
    flex-shrink: 0; letter-spacing: 0.5px;
}

.doc-info { flex: 1; min-width: 0; }
.doc-name { font-size: 15px; font-weight: 600; color: #1e293b; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.doc-meta { display: flex; gap: 14px; font-size: 12px; color: #94a3b8; flex-wrap: wrap; }
.doc-desc { color: #64748b; font-style: italic; }

.doc-actions { display: flex; gap: 8px; flex-shrink: 0; }

.dl-btn {
    padding: 8px 14px; border: none; border-radius: 10px;
    background: #e0f2fe; color: #0369a1;
    cursor: pointer; font-size: 13px; font-weight: 600;
    transition: background 0.2s;
}
.dl-btn:hover { background: #bae6fd; }

.del-btn {
    padding: 8px 12px; border: none; border-radius: 10px;
    background: #fee2e2; color: #dc2626;
    cursor: pointer; font-size: 13px;
    transition: background 0.2s;
}
.del-btn:hover { background: #fecaca; }

/* Modal */
.modal {
    position: fixed; inset: 0; background: rgba(0,0,0,0.5);
    display: flex; justify-content: center; align-items: center; z-index: 999;
}
.modal-content {
    background: white; width: 520px; padding: 40px;
    border-radius: 24px; display: flex; flex-direction: column; gap: 14px;
    max-height: 90vh; overflow-y: auto;
}
.modal-content h2 { margin: 0; }

/* Drop zone */
.drop-zone {
    border: 2px dashed #cbd5e1; border-radius: 16px;
    padding: 32px; text-align: center; cursor: pointer;
    transition: border-color 0.2s, background 0.2s;
    background: #f8fafc;
}
.drop-zone:hover { border-color: #4f46e5; background: #f5f3ff; }
.drop-icon { font-size: 40px; margin-bottom: 8px; }
.drop-text { font-size: 15px; font-weight: 600; color: #4f46e5; margin-bottom: 4px; }
.drop-hint { font-size: 12px; color: #94a3b8; }
.file-chosen { display: flex; align-items: center; gap: 12px; justify-content: center; }
.file-icon-big { font-size: 32px; }

.field { display: flex; flex-direction: column; gap: 4px; }

input, select {
    padding: 13px; border-radius: 12px;
    border: 1px solid #e2e8f0; font-size: 14px;
    font-family: inherit; background: white;
}
input.error { border-color: #ef4444; }
.field-error { font-size: 12px; color: #ef4444; padding-left: 4px; }
.select-label { font-size: 13px; color: #64748b; }

.modal-actions { display: flex; gap: 12px; margin-top: 4px; }

button {
    padding: 12px 20px; border: none; border-radius: 12px;
    background: #0ea5e9; color: white; cursor: pointer;
    font-size: 14px; transition: opacity 0.2s;
}
button:hover { opacity: 0.85; }
button:disabled { opacity: 0.5; cursor: not-allowed; }
.cancel { background: #64748b; }

</style>