const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')

router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT l.*, p.name AS project_name
            FROM logistics l
            LEFT JOIN projects p ON l.project_id = p.id
            ORDER BY l.scheduled_date DESC, l.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('LOGISTICS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки логистики' })
    }
})

router.post('/', authMiddleware, async (req, res) => {
    try {
        const { title, type, from_address, to_address, cargo, driver, vehicle, status, scheduled_date, project_id, notes } = req.body
        if (!title || !to_address) {
            return res.status(400).json({ error: 'Название и адрес назначения обязательны' })
        }
        await pool.query(`
            INSERT INTO logistics
                (title, type, from_address, to_address, cargo, driver, vehicle, status, scheduled_date, project_id, notes)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        `, [title, type, from_address || null, to_address, cargo || null, driver || null, vehicle || null,
            status, scheduled_date || null, project_id || null, notes || null])
        res.json({ success: true })
    } catch (err) {
        console.log('LOGISTICS POST:', err)
        res.status(500).json({ error: 'Ошибка создания рейса' })
    }
})

router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { status } = req.body
        await pool.query('UPDATE logistics SET status = $1 WHERE id = $2', [status, req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM logistics WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
