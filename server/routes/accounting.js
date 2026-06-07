const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const roleMiddleware = require('../middleware/role')

// Финансовые данные доступны только администратору
const adminOnly = [authMiddleware, roleMiddleware(['admin'])]

// Проверяет, существует ли таблица в БД (чтобы не падать до запуска миграций)
async function tableExists(name) {
    const { rows } = await pool.query(
        `SELECT EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = $1
        ) AS exists`,
        [name]
    )
    return rows[0].exists
}

// --- ТРАНЗАКЦИИ ---
router.get('/transactions', ...adminOnly, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT t.*, p.name AS project_name
            FROM transactions t
            LEFT JOIN projects p ON t.project_id = p.id
            ORDER BY t.date DESC, t.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('TX GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки транзакций' })
    }
})

router.post('/transactions', ...adminOnly, async (req, res) => {
    try {
        const { type, amount, category, description, project_id, date } = req.body
        if (!type || !amount || !date) {
            return res.status(400).json({ error: 'Тип, сумма и дата обязательны' })
        }
        await pool.query(`
            INSERT INTO transactions (type, amount, category, description, project_id, date)
            VALUES ($1, $2, $3, $4, $5, $6)
        `, [type, amount, category, description || null, project_id || null, date])
        res.json({ success: true })
    } catch (err) {
        console.log('TX POST:', err)
        res.status(500).json({ error: 'Ошибка добавления транзакции' })
    }
})

router.delete('/transactions/:id', ...adminOnly, async (req, res) => {
    try {
        await pool.query('DELETE FROM transactions WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

// --- ЗАРПЛАТЫ ---
router.get('/salaries', ...adminOnly, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM salaries ORDER BY month DESC, id DESC')
        res.json(result.rows)
    } catch (err) {
        res.status(500).json({ error: 'Ошибка загрузки зарплат' })
    }
})

router.post('/salaries', ...adminOnly, async (req, res) => {
    try {
        const { employee, amount, month, status } = req.body
        if (!employee || !amount || !month) {
            return res.status(400).json({ error: 'Сотрудник, сумма и месяц обязательны' })
        }
        await pool.query(`
            INSERT INTO salaries (employee, amount, month, status) VALUES ($1, $2, $3, $4)
        `, [employee, amount, month, status || 'Не выплачена'])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка добавления' })
    }
})

router.put('/salaries/:id', ...adminOnly, async (req, res) => {
    try {
        const { status } = req.body
        await pool.query('UPDATE salaries SET status = $1 WHERE id = $2', [status, req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

router.delete('/salaries/:id', ...adminOnly, async (req, res) => {
    try {
        await pool.query('DELETE FROM salaries WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

// --- БЮДЖЕТЫ ---
// actual вычисляется автоматически из транзакций (расходы) + КС-2 по каждому проекту
router.get('/budgets', ...adminOnly, async (req, res) => {
    try {
        const hasKs2 = await tableExists('ks2_acts')
        const ks2Sub = hasKs2
            ? `COALESCE((SELECT SUM(k.total_amount) FROM ks2_acts k WHERE k.project_id = pb.project_id AND k.status <> 'Отклонён'), 0)::numeric`
            : `0::numeric`

        const result = await pool.query(`
            SELECT
                pb.id,
                pb.project_id,
                pb.planned,
                p.name AS project_name,
                COALESCE((
                    SELECT SUM(t.amount) FROM transactions t
                    WHERE t.project_id = pb.project_id AND t.type = 'expense'
                ), 0)::numeric AS tx_expenses,
                ${ks2Sub} AS ks2_total
            FROM project_budgets pb
            LEFT JOIN projects p ON pb.project_id = p.id
            ORDER BY pb.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('BUDGETS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки бюджетов' })
    }
})

router.post('/budgets', ...adminOnly, async (req, res) => {
    try {
        const { project_id, planned } = req.body
        if (!project_id || planned === undefined) {
            return res.status(400).json({ error: 'Проект и плановый бюджет обязательны' })
        }
        await pool.query(`
            INSERT INTO project_budgets (project_id, planned, actual)
            VALUES ($1, $2, 0)
            ON CONFLICT (project_id) DO UPDATE SET planned = $2
        `, [project_id, planned])
        res.json({ success: true })
    } catch (err) {
        console.log('BUDGET POST:', err)
        res.status(500).json({ error: 'Ошибка сохранения бюджета' })
    }
})

router.delete('/budgets/:id', ...adminOnly, async (req, res) => {
    try {
        await pool.query('DELETE FROM project_budgets WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

// --- СВОДКА (все цифры одним запросом) ---
router.get('/summary', ...adminOnly, async (req, res) => {
    try {
        const [hasKs2, hasKs3] = await Promise.all([
            tableExists('ks2_acts'),
            tableExists('ks3_acts'),
        ])

        const [txRow, salRow, contractRow, ks2Row, ks3Row] = await Promise.all([
            pool.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN type='income'  THEN amount ELSE 0 END), 0) AS income,
                    COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0) AS expense
                FROM transactions
            `),
            pool.query(`
                SELECT
                    COALESCE(SUM(amount), 0) AS total,
                    COALESCE(SUM(CASE WHEN status='Не выплачена' THEN amount ELSE 0 END), 0) AS unpaid
                FROM salaries
            `),
            pool.query(`
                SELECT COALESCE(SUM(amount), 0) AS active
                FROM contracts WHERE status = 'Активный'
            `),
            hasKs2
                ? pool.query(`SELECT COALESCE(SUM(total_amount), 0) AS total FROM ks2_acts WHERE status <> 'Отклонён'`)
                : Promise.resolve({ rows: [{ total: 0 }] }),
            hasKs3
                ? pool.query(`SELECT COALESCE(SUM(total_amount), 0) AS certified FROM ks3_acts WHERE status IN ('Утверждён', 'Оплачен')`)
                : Promise.resolve({ rows: [{ certified: 0 }] }),
        ])

        res.json({
            income:           Number(txRow.rows[0].income),
            expense:          Number(txRow.rows[0].expense),
            salary_total:     Number(salRow.rows[0].total),
            salary_unpaid:    Number(salRow.rows[0].unpaid),
            contracts_active: Number(contractRow.rows[0].active),
            ks2_total:        Number(ks2Row.rows[0].total),
            ks3_certified:    Number(ks3Row.rows[0].certified),
        })
    } catch (err) {
        console.log('SUMMARY:', err)
        res.status(500).json({ error: 'Ошибка загрузки сводки' })
    }
})

// --- ОТЧЁТ ПО ПРОЕКТАМ ---
router.get('/project-report', ...adminOnly, async (req, res) => {
    try {
        const hasKs2 = await tableExists('ks2_acts')
        const ks2Sub = hasKs2
            ? `COALESCE((SELECT SUM(total_amount) FROM ks2_acts k WHERE k.project_id = p.id AND k.status <> 'Отклонён'), 0)::numeric`
            : `0::numeric`

        const { rows } = await pool.query(`
            SELECT
                p.id,
                p.name,
                COALESCE(pb.planned, 0)::numeric AS planned,
                COALESCE((
                    SELECT SUM(amount) FROM transactions t
                    WHERE t.project_id = p.id AND t.type = 'income'
                ), 0)::numeric AS income,
                COALESCE((
                    SELECT SUM(amount) FROM transactions t
                    WHERE t.project_id = p.id AND t.type = 'expense'
                ), 0)::numeric AS expense,
                ${ks2Sub} AS ks2_total
            FROM projects p
            LEFT JOIN project_budgets pb ON pb.project_id = p.id
            ORDER BY p.name
        `)
        res.json(rows)
    } catch (err) {
        console.log('PROJECT-REPORT:', err)
        res.status(500).json({ error: 'Ошибка загрузки отчёта' })
    }
})

module.exports = router
