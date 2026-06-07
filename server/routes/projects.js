const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const roleMiddleware = require('../middleware/role')
const redisClient    = require('../redis')

router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM projects ORDER BY id DESC')
        res.json(result.rows)
    } catch (err) {
        console.error('PROJECTS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки объектов' })
    }
})

router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, address, lat, lng, type, customer, description, status, start_date, end_date, responsible } = req.body
        if (!name) return res.status(400).json({ error: 'Название обязательно' })

        await pool.query(`
            INSERT INTO projects (name, address, lat, lng, type, customer, description, status, start_date, end_date, responsible)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `, [name, address, lat || null, lng || null, type, customer, description, status, start_date || null, end_date || null, responsible || null])

        await redisClient.del('dashboard')
        res.json({ success: true })
    } catch (err) {
        console.log('PROJECTS POST:', err)
        res.status(500).json({ error: 'Ошибка создания объекта' })
    }
})

router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { name, address, lat, lng, type, customer, description, status, start_date, end_date, responsible } = req.body
        if (!name) return res.status(400).json({ error: 'Название обязательно' })

        await pool.query(`
            UPDATE projects SET
                name=$1, address=$2, lat=$3, lng=$4, type=$5, customer=$6, description=$7,
                status=$8, start_date=$9, end_date=$10, responsible=$11
            WHERE id=$12
        `, [name, address, lat || null, lng || null, type, customer, description, status,
            start_date || null, end_date || null, responsible || null, req.params.id])

        res.json({ success: true })
    } catch (err) {
        console.log('PROJECTS PUT:', err)
        res.status(500).json({ error: 'Ошибка обновления объекта' })
    }
})

// Только администратор может удалять проекты
router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
    try {
        const { id } = req.params
        await pool.query('DELETE FROM tasks    WHERE project_id = $1', [id])
        await pool.query('DELETE FROM materials WHERE project_id = $1', [id])
        await pool.query('DELETE FROM projects  WHERE id = $1',         [id])
        await redisClient.del('dashboard')
        res.json({ success: true })
    } catch (err) {
        console.log('PROJECTS DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
