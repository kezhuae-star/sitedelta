const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')

// ---- НАРЯДЫ-ДОПУСКИ ----
router.get('/permits', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.*, pr.name AS project_name
            FROM permits p
            LEFT JOIN projects pr ON p.project_id = pr.id
            ORDER BY p.created_at DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('PERMITS GET:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.post('/permits', authMiddleware, async (req, res) => {
    try {
        const { number, type, project_id, work_description, location, start_date, end_date, responsible, workers, safety_measures, status } = req.body
        await pool.query(`
            INSERT INTO permits
                (number, type, project_id, work_description, location, start_date, end_date, responsible, workers, safety_measures, status)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        `, [number, type, project_id || null, work_description, location,
            start_date || null, end_date || null, responsible, workers, safety_measures, status])
        res.json({ success: true })
    } catch (err) {
        console.log('PERMITS POST:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.put('/permits/:id', authMiddleware, async (req, res) => {
    try {
        const { number, type, project_id, work_description, location, start_date, end_date, responsible, workers, safety_measures, status } = req.body
        await pool.query(`
            UPDATE permits SET
                number=$1, type=$2, project_id=$3, work_description=$4, location=$5,
                start_date=$6, end_date=$7, responsible=$8, workers=$9, safety_measures=$10, status=$11
            WHERE id=$12
        `, [number, type, project_id || null, work_description, location,
            start_date || null, end_date || null, responsible, workers, safety_measures, status, req.params.id])
        res.json({ success: true })
    } catch (err) {
        console.log('PERMITS PUT:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.delete('/permits/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM permits WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

// ---- ИНСТРУКТАЖИ ----
router.get('/briefings', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT b.*, p.name AS project_name
            FROM briefings b
            LEFT JOIN projects p ON b.project_id = p.id
            ORDER BY b.date DESC, b.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.post('/briefings', authMiddleware, async (req, res) => {
    try {
        const { type, employee, position, project_id, instructor, date, topic, result, notes } = req.body
        await pool.query(`
            INSERT INTO briefings (type, employee, position, project_id, instructor, date, topic, result, notes)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        `, [type, employee, position, project_id || null, instructor, date, topic, result, notes])
        res.json({ success: true })
    } catch (err) {
        console.log('BRIEFINGS POST:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.delete('/briefings/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM briefings WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

// ---- ВХОДНОЙ КОНТРОЛЬ ----
router.get('/input-control', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT ic.*, p.name AS project_name
            FROM input_control ic
            LEFT JOIN projects p ON ic.project_id = p.id
            ORDER BY ic.delivery_date DESC, ic.id DESC
        `)
        res.json(result.rows)
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.post('/input-control', authMiddleware, async (req, res) => {
    try {
        const { material_name, supplier, quantity, unit, delivery_date, project_id, certificate_number, inspector, result, defects, notes } = req.body
        await pool.query(`
            INSERT INTO input_control
                (material_name, supplier, quantity, unit, delivery_date, project_id, certificate_number, inspector, result, defects, notes)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        `, [material_name, supplier, quantity || null, unit, delivery_date, project_id || null,
            certificate_number, inspector, result, defects, notes])
        res.json({ success: true })
    } catch (err) {
        console.log('INPUT CONTROL POST:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.delete('/input-control/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM input_control WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

// ---- АКТЫ СКРЫТЫХ РАБОТ ----
router.get('/hidden-works', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT hw.*, p.name AS project_name
            FROM hidden_works hw
            LEFT JOIN projects p ON hw.project_id = p.id
            ORDER BY hw.created_at DESC
        `)
        res.json(result.rows)
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.post('/hidden-works', authMiddleware, async (req, res) => {
    try {
        const { number, project_id, work_type, work_description, location, executor, customer_rep, technical_supervisor, start_date, end_date, sign_date, materials_used, notes, status } = req.body
        await pool.query(`
            INSERT INTO hidden_works
                (number, project_id, work_type, work_description, location, executor, customer_rep,
                 technical_supervisor, start_date, end_date, sign_date, materials_used, notes, status)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        `, [number, project_id || null, work_type, work_description, location, executor, customer_rep,
            technical_supervisor, start_date || null, end_date || null, sign_date || null,
            materials_used, notes, status])
        res.json({ success: true })
    } catch (err) {
        console.log('HIDDEN WORKS POST:', err)
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.put('/hidden-works/:id', authMiddleware, async (req, res) => {
    try {
        const { status } = req.body
        await pool.query('UPDATE hidden_works SET status=$1 WHERE id=$2', [status, req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

router.delete('/hidden-works/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM hidden_works WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка' })
    }
})

// ---- ДОГОВОРЫ ----
router.get('/contracts', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.*, p.name AS project_name
            FROM contracts c
            LEFT JOIN projects p ON c.project_id = p.id
            ORDER BY c.created_at DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('CONTRACTS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки договоров' })
    }
})

router.post('/contracts', authMiddleware, async (req, res) => {
    try {
        const { number, title, counterparty, type, amount, status, start_date, end_date, project_id, description } = req.body
        await pool.query(`
            INSERT INTO contracts
                (number, title, counterparty, type, amount, status, start_date, end_date, project_id, description)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        `, [number, title, counterparty, type, amount || null, status,
            start_date || null, end_date || null, project_id || null, description || null])
        res.json({ success: true })
    } catch (err) {
        console.log('CONTRACTS POST:', err)
        res.status(500).json({ error: 'Ошибка создания договора' })
    }
})

router.put('/contracts/:id', authMiddleware, async (req, res) => {
    try {
        const { number, title, counterparty, type, amount, status, start_date, end_date, project_id, description } = req.body
        await pool.query(`
            UPDATE contracts SET
                number=$1, title=$2, counterparty=$3, type=$4, amount=$5,
                status=$6, start_date=$7, end_date=$8, project_id=$9, description=$10
            WHERE id=$11
        `, [number, title, counterparty, type, amount || null, status,
            start_date || null, end_date || null, project_id || null, description || null, req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

router.delete('/contracts/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM contracts WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
