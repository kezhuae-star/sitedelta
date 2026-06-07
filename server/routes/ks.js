/**
 * КС-2 (Акты о приёмке выполненных работ)
 * КС-3 (Справки о стоимости выполненных работ)
 *
 * GET    /api/ks2              — список всех КС-2
 * GET    /api/ks2/:id          — КС-2 с позициями
 * POST   /api/ks2              — создать КС-2 (с позициями в теле)
 * PUT    /api/ks2/:id          — обновить КС-2 (позиции пересоздаются)
 * DELETE /api/ks2/:id          — удалить КС-2
 *
 * GET    /api/ks3              — список всех КС-3
 * POST   /api/ks3              — создать КС-3
 * PUT    /api/ks3/:id/status   — обновить статус КС-3
 * DELETE /api/ks3/:id          — удалить КС-3
 */
const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')

// ── Хелпер: вычислить итог по позициям ───────────────────────────────────
function calcTotal(items) {
    return items.reduce((s, it) =>
        s + (parseFloat(it.unit_price) || 0) * (parseFloat(it.volume_fact) || 0), 0)
}

// ══════════════════════════════════════════════════════════════════
//  КС-2
// ══════════════════════════════════════════════════════════════════

// GET /api/ks2 — список
router.get('/ks2', authMiddleware, async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT k.*, p.name AS project_name,
                   (SELECT COUNT(*) FROM ks2_items WHERE ks2_id = k.id) AS items_count
            FROM ks2_acts k
            LEFT JOIN projects p ON k.project_id = p.id
            ORDER BY k.date DESC, k.id DESC
        `)
        res.json(rows)
    } catch (err) {
        console.log('KS2 GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки' })
    }
})

// GET /api/ks2/:id — с позициями
router.get('/ks2/:id', authMiddleware, async (req, res) => {
    try {
        const { rows: [act] } = await pool.query(`
            SELECT k.*, p.name AS project_name
            FROM ks2_acts k LEFT JOIN projects p ON k.project_id = p.id
            WHERE k.id = $1
        `, [req.params.id])

        if (!act) return res.status(404).json({ error: 'Акт не найден' })

        const { rows: items } = await pool.query(
            'SELECT * FROM ks2_items WHERE ks2_id = $1 ORDER BY row_number',
            [req.params.id]
        )
        res.json({ ...act, items })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка загрузки' })
    }
})

// POST /api/ks2 — создать
router.post('/ks2', authMiddleware, async (req, res) => {
    const client = await pool.connect()
    try {
        await client.query('BEGIN')
        const {
            number, date, project_id, contractor, customer,
            contract_number, contract_date, period_start, period_end,
            status, notes, items = []
        } = req.body

        if (!number?.trim() || !date) {
            return res.status(400).json({ error: 'Номер и дата обязательны' })
        }

        const total = calcTotal(items)

        const { rows: [act] } = await client.query(`
            INSERT INTO ks2_acts
                (number, date, project_id, contractor, customer,
                 contract_number, contract_date, period_start, period_end,
                 total_amount, status, notes)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
            RETURNING id
        `, [number.trim(), date, project_id || null, contractor || null, customer || null,
            contract_number || null, contract_date || null,
            period_start || null, period_end || null,
            total, status || 'Черновик', notes || null])

        for (const [i, it] of items.entries()) {
            await client.query(`
                INSERT INTO ks2_items
                    (ks2_id, row_number, work_name, unit, unit_price, volume_plan, volume_fact, task_id)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            `, [act.id, i + 1, it.work_name || '—', it.unit || 'м³',
                parseFloat(it.unit_price) || 0,
                parseFloat(it.volume_plan) || null,
                parseFloat(it.volume_fact) || 0,
                it.task_id || null])
        }

        await client.query('COMMIT')
        res.json({ success: true, id: act.id })
    } catch (err) {
        await client.query('ROLLBACK')
        console.log('KS2 POST:', err)
        res.status(500).json({ error: 'Ошибка создания акта' })
    } finally {
        client.release()
    }
})

// PUT /api/ks2/:id — обновить (позиции пересоздаются)
router.put('/ks2/:id', authMiddleware, async (req, res) => {
    const client = await pool.connect()
    try {
        await client.query('BEGIN')
        const {
            number, date, project_id, contractor, customer,
            contract_number, contract_date, period_start, period_end,
            status, notes, items = []
        } = req.body

        const total = calcTotal(items)

        await client.query(`
            UPDATE ks2_acts SET
                number=$1, date=$2, project_id=$3, contractor=$4, customer=$5,
                contract_number=$6, contract_date=$7, period_start=$8, period_end=$9,
                total_amount=$10, status=$11, notes=$12
            WHERE id=$13
        `, [number, date, project_id || null, contractor || null, customer || null,
            contract_number || null, contract_date || null,
            period_start || null, period_end || null,
            total, status || 'Черновик', notes || null, req.params.id])

        await client.query('DELETE FROM ks2_items WHERE ks2_id=$1', [req.params.id])

        for (const [i, it] of items.entries()) {
            await client.query(`
                INSERT INTO ks2_items
                    (ks2_id, row_number, work_name, unit, unit_price, volume_plan, volume_fact, task_id)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            `, [req.params.id, i + 1, it.work_name || '—', it.unit || 'м³',
                parseFloat(it.unit_price) || 0,
                parseFloat(it.volume_plan) || null,
                parseFloat(it.volume_fact) || 0,
                it.task_id || null])
        }

        await client.query('COMMIT')
        res.json({ success: true })
    } catch (err) {
        await client.query('ROLLBACK')
        res.status(500).json({ error: 'Ошибка обновления' })
    } finally {
        client.release()
    }
})

// DELETE /api/ks2/:id
router.delete('/ks2/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM ks2_acts WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

// ══════════════════════════════════════════════════════════════════
//  КС-3
// ══════════════════════════════════════════════════════════════════

// GET /api/ks3 — список с id привязанных КС-2
router.get('/ks3', authMiddleware, async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT k.*, p.name AS project_name,
                   COALESCE(
                       json_agg(json_build_object('id', a.id, 'number', a.number, 'total_amount', a.total_amount))
                       FILTER (WHERE a.id IS NOT NULL), '[]'
                   ) AS ks2_acts
            FROM ks3_acts k
            LEFT JOIN projects p   ON k.project_id = p.id
            LEFT JOIN ks3_ks2  kl  ON kl.ks3_id = k.id
            LEFT JOIN ks2_acts a   ON a.id = kl.ks2_id
            GROUP BY k.id, p.name
            ORDER BY k.date DESC
        `)
        res.json(rows)
    } catch (err) {
        res.status(500).json({ error: 'Ошибка загрузки' })
    }
})

// POST /api/ks3 — создать
router.post('/ks3', authMiddleware, async (req, res) => {
    const client = await pool.connect()
    try {
        await client.query('BEGIN')
        const {
            number, date, project_id, contractor, customer,
            contract_number, period_start, period_end, status, ks2_ids = []
        } = req.body

        if (!number?.trim() || !date) {
            return res.status(400).json({ error: 'Номер и дата обязательны' })
        }

        // Сумма = сумма выбранных КС-2
        let total = 0
        if (ks2_ids.length) {
            const { rows } = await client.query(
                'SELECT COALESCE(SUM(total_amount),0) AS t FROM ks2_acts WHERE id = ANY($1)',
                [ks2_ids]
            )
            total = parseFloat(rows[0].t) || 0
        }

        const { rows: [act] } = await client.query(`
            INSERT INTO ks3_acts
                (number, date, project_id, contractor, customer,
                 contract_number, period_start, period_end, total_amount, status)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            RETURNING id
        `, [number.trim(), date, project_id || null, contractor || null, customer || null,
            contract_number || null, period_start || null, period_end || null,
            total, status || 'Черновик'])

        for (const id of ks2_ids) {
            await client.query('INSERT INTO ks3_ks2 (ks3_id, ks2_id) VALUES ($1,$2)', [act.id, id])
        }

        await client.query('COMMIT')
        res.json({ success: true, id: act.id })
    } catch (err) {
        await client.query('ROLLBACK')
        res.status(500).json({ error: 'Ошибка создания' })
    } finally {
        client.release()
    }
})

// PUT /api/ks3/:id/status — только статус
router.put('/ks3/:id/status', authMiddleware, async (req, res) => {
    try {
        await pool.query('UPDATE ks3_acts SET status=$1 WHERE id=$2', [req.body.status, req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

// DELETE /api/ks3/:id
router.delete('/ks3/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM ks3_acts WHERE id=$1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
