/**
 * Excel — экспорт и импорт данных
 * GET  /api/export/:entity  → скачать .xlsx
 * POST /api/import/:entity  → загрузить .xlsx (multipart/form-data, поле "file")
 */
const express        = require('express')
const router         = express.Router()
const XLSX           = require('xlsx')
const multer         = require('multer')
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const roleMiddleware = require('../middleware/role')

// Файл только в памяти, не на диск
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
    fileFilter: (req, file, cb) => {
        const ok = /\.(xlsx|xls)$/.test(file.originalname.toLowerCase())
        cb(ok ? null : new Error('Только .xlsx / .xls'), ok)
    },
})

// ── Хелперы ────────────────────────────────────────────────────────────────

/** Отправить буфер xlsx как скачиваемый файл */
function sendXlsx(res, rows, sheetName, filename) {
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(rows)

    // Авто-ширина столбцов
    const cols = Object.keys(rows[0] || {})
    ws['!cols'] = cols.map(k => ({
        wch: Math.max(k.length, ...rows.map(r => String(r[k] ?? '').length), 8)
    }))

    XLSX.utils.book_append_sheet(wb, ws, sheetName)
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(filename + '.xlsx')}`)
    res.send(buf)
}

/** Читать первый лист из буфера, вернуть массив объектов */
function parseXlsx(buffer) {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true })
    const ws = wb.Sheets[wb.SheetNames[0]]
    return XLSX.utils.sheet_to_json(ws, { defval: '' })
}

/** Строку «дд.мм.гггг» или объект Date → 'YYYY-MM-DD' или null */
function toIsoDate(raw) {
    if (!raw) return null
    if (raw instanceof Date) return raw.toISOString().split('T')[0]
    const s = String(raw).trim()
    const dm = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
    if (dm) return `${dm[3]}-${dm[2].padStart(2,'0')}-${dm[1].padStart(2,'0')}`
    const iso = s.match(/^\d{4}-\d{2}-\d{2}/)
    if (iso) return iso[0]
    return null
}

function str(v) { return String(v ?? '').trim() }
function num(v) { const n = parseFloat(v); return isNaN(n) ? null : n }

// ════════════════════════════════════════════════════════════════
//  ЭКСПОРТ
// ════════════════════════════════════════════════════════════════

// Сотрудники
router.get('/export/employees', authMiddleware, async (req, res) => {
    const { rows } = await pool.query('SELECT full_name,position,phone FROM employees ORDER BY full_name')
    sendXlsx(res, rows.map(r => ({
        'ФИО':       r.full_name,
        'Должность': r.position || '',
        'Телефон':   r.phone    || '',
    })), 'Сотрудники', 'Сотрудники')
})

// Задачи
router.get('/export/tasks', authMiddleware, async (req, res) => {
    const { rows } = await pool.query(`
        SELECT t.*, p.name AS project_name
        FROM tasks t LEFT JOIN projects p ON t.project_id = p.id
        ORDER BY t.id DESC`)
    sendXlsx(res, rows.map(r => ({
        'Название':       r.title,
        'Вид работ':      r.work_type      || '',
        'Этап':           r.stage          || '',
        'Объект':         r.project_name   || '',
        'Ответственный':  r.responsible    || '',
        'Объём план':     r.volume_plan    ?? '',
        'Объём факт':     r.volume_fact    ?? '',
        'Ед. изм.':       r.volume_unit    || '',
        'Срок':           r.deadline ? new Date(r.deadline).toLocaleDateString('ru-RU') : '',
        'Приоритет':      r.priority       || '',
        'Статус':         r.status         || '',
        'Описание':       r.description    || '',
        'Отчёт':          r.progress_report|| '',
    })), 'Задачи', 'Журнал работ')
})

// Объекты
router.get('/export/projects', authMiddleware, async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM projects ORDER BY id DESC')
    sendXlsx(res, rows.map(r => ({
        'Название':      r.name,
        'Адрес':         r.address      || '',
        'Тип':           r.type         || '',
        'Заказчик':      r.customer     || '',
        'Ответственный': r.responsible  || '',
        'Статус':        r.status       || '',
        'Дата начала':   r.start_date ? new Date(r.start_date).toLocaleDateString('ru-RU') : '',
        'Дата сдачи':    r.end_date   ? new Date(r.end_date).toLocaleDateString('ru-RU')   : '',
        'Описание':      r.description  || '',
    })), 'Объекты', 'Объекты')
})

// Материалы
router.get('/export/materials', authMiddleware, async (req, res) => {
    const { rows } = await pool.query(`
        SELECT m.*, p.name AS project_name
        FROM materials m LEFT JOIN projects p ON m.project_id = p.id ORDER BY m.id DESC`)
    sendXlsx(res, rows.map(r => ({
        'Наименование': r.name,
        'Объект':       r.project_name || '',
        'Получено':     r.received     ?? 0,
        'Расход':       r.expense      ?? 0,
        'Остаток':      (r.received ?? 0) - (r.expense ?? 0),
        'Ед. изм.':     r.unit         || '',
        'Поставщик':    r.supplier     || '',
    })), 'Материалы', 'Материалы')
})

// Логистика
router.get('/export/logistics', authMiddleware, async (req, res) => {
    const { rows } = await pool.query(`
        SELECT l.*, p.name AS project_name
        FROM logistics l LEFT JOIN projects p ON l.project_id = p.id ORDER BY l.scheduled_date DESC`)
    sendXlsx(res, rows.map(r => ({
        'Название':    r.title,
        'Тип':         r.type           || '',
        'Откуда':      r.from_address   || '',
        'Куда':        r.to_address     || '',
        'Груз':        r.cargo          || '',
        'Водитель':    r.driver         || '',
        'ТС':          r.vehicle        || '',
        'Статус':      r.status         || '',
        'Дата':        r.scheduled_date ? new Date(r.scheduled_date).toLocaleDateString('ru-RU') : '',
        'Объект':      r.project_name   || '',
        'Примечания':  r.notes          || '',
    })), 'Логистика', 'Логистика')
})

// Транзакции (только admin)
router.get('/export/transactions', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
    const { rows } = await pool.query(`
        SELECT t.*, p.name AS project_name
        FROM transactions t LEFT JOIN projects p ON t.project_id = p.id ORDER BY t.date DESC`)
    sendXlsx(res, rows.map(r => ({
        'Тип':       r.type === 'income' ? 'Доход' : 'Расход',
        'Сумма':     r.amount,
        'Категория': r.category    || '',
        'Описание':  r.description || '',
        'Дата':      r.date ? new Date(r.date).toLocaleDateString('ru-RU') : '',
        'Объект':    r.project_name|| '',
    })), 'Транзакции', 'Транзакции')
})

// Зарплаты (только admin)
router.get('/export/salaries', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM salaries ORDER BY month DESC')
    sendXlsx(res, rows.map(r => ({
        'ФИО':        r.employee  || '',
        'Должность':  r.position  || '',
        'Сумма':      r.amount,
        'Месяц':      r.month     || '',
        'Статус':     r.status    || '',
        'Примечание': r.notes     || '',
    })), 'Зарплаты', 'Зарплаты')
})

// ════════════════════════════════════════════════════════════════
//  ИМПОРТ
// ════════════════════════════════════════════════════════════════

// Сотрудники
router.post('/import/employees', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const name = str(row['ФИО'] || row['full_name'])
            if (!name) { errors.push(`Строка ${i + 2}: пустое ФИО`); continue }
            try {
                await pool.query(
                    `INSERT INTO employees (full_name, position, phone)
                     VALUES ($1,$2,$3) ON CONFLICT (LOWER(TRIM(full_name))) DO NOTHING`,
                    [name, str(row['Должность']) || null, str(row['Телефон']) || null])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2}: ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

// Задачи
router.post('/import/tasks', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        const { rows: projects } = await pool.query('SELECT id, LOWER(name) AS n FROM projects')
        const pmap = Object.fromEntries(projects.map(p => [p.n, p.id]))
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const title = str(row['Название'] || row['title'])
            if (!title) { errors.push(`Строка ${i + 2}: пустое название`); continue }
            const pname = str(row['Объект']).toLowerCase()
            try {
                await pool.query(`
                    INSERT INTO tasks
                        (title,work_type,stage,project_id,responsible,
                         volume_plan,volume_fact,volume_unit,deadline,priority,status,description,progress_report)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
                    [title,
                     str(row['Вид работ'])    || 'Прочие работы',
                     str(row['Этап'])         || 'Подготовительный',
                     pname ? (pmap[pname] || null) : null,
                     str(row['Ответственный'])|| null,
                     num(row['Объём план']),
                     num(row['Объём факт']),
                     str(row['Ед. изм.'])     || 'м³',
                     toIsoDate(row['Срок']),
                     str(row['Приоритет'])    || 'Средний',
                     str(row['Статус'])       || 'Назначена',
                     str(row['Описание'])     || null,
                     str(row['Отчёт'])        || null,
                    ])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2} («${title}»): ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

// Объекты
router.post('/import/projects', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const name    = str(row['Название'])
            const address = str(row['Адрес'])
            if (!name || !address) { errors.push(`Строка ${i + 2}: нужны Название и Адрес`); continue }
            try {
                await pool.query(`
                    INSERT INTO projects
                        (name,address,type,customer,responsible,status,start_date,end_date,description)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                    [name, address,
                     str(row['Тип'])          || null,
                     str(row['Заказчик'])     || null,
                     str(row['Ответственный'])|| null,
                     str(row['Статус'])       || 'В работе',
                     toIsoDate(row['Дата начала']),
                     toIsoDate(row['Дата сдачи']),
                     str(row['Описание'])     || null,
                    ])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2}: ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

// Материалы
router.post('/import/materials', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        const { rows: projects } = await pool.query('SELECT id, LOWER(name) AS n FROM projects')
        const pmap = Object.fromEntries(projects.map(p => [p.n, p.id]))
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const name = str(row['Наименование'] || row['name'])
            if (!name) { errors.push(`Строка ${i + 2}: пустое наименование`); continue }
            const pname = str(row['Объект']).toLowerCase()
            try {
                await pool.query(`
                    INSERT INTO materials (name,project_id,received,expense,unit,quantity,supplier)
                    VALUES ($1,$2,$3,$4,$5,$6,$7)`,
                    [name,
                     pname ? (pmap[pname] || null) : null,
                     num(row['Получено']) ?? 0,
                     num(row['Расход'])   ?? 0,
                     str(row['Ед. изм.'])  || 'т',
                     0,
                     str(row['Поставщик']) || '',
                    ])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2}: ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

// Логистика
router.post('/import/logistics', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        const { rows: projects } = await pool.query('SELECT id, LOWER(name) AS n FROM projects')
        const pmap = Object.fromEntries(projects.map(p => [p.n, p.id]))
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const title     = str(row['Название'])
            const toAddress = str(row['Куда'])
            if (!title || !toAddress) { errors.push(`Строка ${i + 2}: нужны Название и Куда`); continue }
            const pname = str(row['Объект']).toLowerCase()
            try {
                await pool.query(`
                    INSERT INTO logistics
                        (title,type,from_address,to_address,cargo,driver,vehicle,status,scheduled_date,project_id,notes)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
                    [title,
                     str(row['Тип'])        || null,
                     str(row['Откуда'])     || null,
                     toAddress,
                     str(row['Груз'])       || null,
                     str(row['Водитель'])   || null,
                     str(row['ТС'])         || null,
                     str(row['Статус'])     || 'Запланирован',
                     toIsoDate(row['Дата']),
                     pname ? (pmap[pname] || null) : null,
                     str(row['Примечания']) || null,
                    ])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2}: ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

// Транзакции (только admin)
router.post('/import/transactions', authMiddleware, roleMiddleware(['admin']), upload.single('file'), async (req, res) => {
    try {
        const rows = parseXlsx(req.file.buffer)
        const { rows: projects } = await pool.query('SELECT id, LOWER(name) AS n FROM projects')
        const pmap = Object.fromEntries(projects.map(p => [p.n, p.id]))
        let imported = 0; const errors = []

        for (const [i, row] of rows.entries()) {
            const typeRaw = str(row['Тип'])
            const type    = typeRaw === 'Доход' ? 'income' : typeRaw === 'Расход' ? 'expense' : typeRaw
            const amount  = num(row['Сумма'])
            const date    = toIsoDate(row['Дата'])

            if (!type || !amount || !date) {
                errors.push(`Строка ${i + 2}: нужны Тип (Доход/Расход), Сумма и Дата`); continue
            }
            const pname = str(row['Объект']).toLowerCase()
            try {
                await pool.query(`
                    INSERT INTO transactions (type,amount,category,description,project_id,date)
                    VALUES ($1,$2,$3,$4,$5,$6)`,
                    [type, amount,
                     str(row['Категория'])  || null,
                     str(row['Описание'])   || null,
                     pname ? (pmap[pname] || null) : null,
                     date,
                    ])
                imported++
            } catch (e) { errors.push(`Строка ${i + 2}: ${e.message}`) }
        }
        res.json({ imported, errors })
    } catch (e) { res.status(400).json({ error: e.message }) }
})

module.exports = router
