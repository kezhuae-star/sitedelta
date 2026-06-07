const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')

// GET /api/employees — список всех сотрудников
router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM employees ORDER BY full_name ASC'
        )
        res.json(result.rows)
    } catch (err) {
        console.log('EMPLOYEES GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки сотрудников' })
    }
})

// POST /api/employees — добавить сотрудника
// Если такое ФИО уже есть — возвращаем существующего (не дублируем)
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { full_name, position, phone } = req.body
        const name = full_name?.trim()
        if (!name) return res.status(400).json({ error: 'ФИО обязательно' })

        // Проверяем существование (case-insensitive)
        const existing = await pool.query(
            'SELECT * FROM employees WHERE LOWER(TRIM(full_name)) = LOWER($1)',
            [name]
        )
        if (existing.rows.length) {
            return res.json({ ...existing.rows[0], already_exists: true })
        }

        const result = await pool.query(
            'INSERT INTO employees (full_name, position, phone) VALUES ($1, $2, $3) RETURNING *',
            [name, position?.trim() || null, phone?.trim() || null]
        )
        res.json(result.rows[0])
    } catch (err) {
        console.log('EMPLOYEES POST:', err)
        res.status(500).json({ error: 'Ошибка добавления сотрудника' })
    }
})

// PUT /api/employees/:id — обновить данные
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { full_name, position, phone } = req.body
        const name = full_name?.trim()
        if (!name) return res.status(400).json({ error: 'ФИО обязательно' })

        await pool.query(
            'UPDATE employees SET full_name=$1, position=$2, phone=$3 WHERE id=$4',
            [name, position?.trim() || null, phone?.trim() || null, req.params.id]
        )
        res.json({ success: true })
    } catch (err) {
        console.log('EMPLOYEES PUT:', err)
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

// DELETE /api/employees/:id
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM employees WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        console.log('EMPLOYEES DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
