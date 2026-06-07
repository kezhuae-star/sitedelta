const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const redisClient    = require('../redis')

router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT m.*, p.name AS project_name
            FROM materials m
            LEFT JOIN projects p ON m.project_id = p.id
            ORDER BY m.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('MATERIALS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки материалов' })
    }
})

router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, project_id, received, expense, unit, quantity, supplier } = req.body
        if (!name) return res.status(400).json({ error: 'Название материала обязательно' })

        await pool.query(`
            INSERT INTO materials (name, project_id, received, expense, unit, quantity, supplier)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [name, project_id || null, received || 0, expense || 0, unit || 'т', quantity || 0, supplier || ''])

        await redisClient.del('dashboard')
        res.json({ success: true })
    } catch (err) {
        console.log('MATERIALS POST:', err)
        res.status(500).json({ error: 'Ошибка добавления материала' })
    }
})

router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { name, project_id, received, expense, unit, quantity, supplier } = req.body
        await pool.query(`
            UPDATE materials SET
                name=$1, project_id=$2, received=$3, expense=$4, unit=$5, quantity=$6, supplier=$7
            WHERE id=$8
        `, [name, project_id || null, received || 0, expense || 0, unit || 'т', quantity || 0, supplier || '', req.params.id])
        res.json({ success: true })
    } catch (err) {
        console.log('MATERIALS PUT:', err)
        res.status(500).json({ error: 'Ошибка обновления материала' })
    }
})

router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM materials WHERE id = $1', [req.params.id])
        await redisClient.del('dashboard')
        res.json({ success: true })
    } catch (err) {
        console.log('MATERIALS DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
