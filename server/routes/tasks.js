const express        = require('express')
const router         = express.Router()
const path           = require('path')
const fs             = require('fs')
const multer         = require('multer')
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const redisClient    = require('../redis')

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename:    (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
})
const upload = multer({ storage })

router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT t.*, p.name AS project_name
            FROM tasks t
            LEFT JOIN projects p ON t.project_id = p.id
            ORDER BY t.id DESC
        `)

        const photosResult = await pool.query('SELECT * FROM task_photos ORDER BY created_at ASC')
        const photosByTask = {}
        for (const ph of photosResult.rows) {
            if (!photosByTask[ph.task_id]) photosByTask[ph.task_id] = []
            photosByTask[ph.task_id].push(ph)
        }
        for (const task of result.rows) {
            task.photos = photosByTask[task.id] || []
        }

        res.json(result.rows)
    } catch (err) {
        console.log('TASKS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки задач' })
    }
})

router.post('/', authMiddleware, async (req, res) => {
    try {
        const {
            title, description, responsible, deadline, priority,
            status, project_id, work_type, stage,
            volume_plan, volume_fact, volume_unit, progress_report
        } = req.body
        if (!title) return res.status(400).json({ error: 'Название задачи обязательно' })

        const result = await pool.query(`
            INSERT INTO tasks
                (title, description, responsible, deadline, priority, status,
                 project_id, work_type, stage, volume_plan, volume_fact, volume_unit, progress_report)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
            RETURNING id
        `, [
            title, description, responsible, deadline || null, priority,
            status || 'Назначена', project_id || null,
            work_type, stage, volume_plan || null, volume_fact || null,
            volume_unit || 'м³', progress_report
        ])

        await redisClient.del('dashboard')
        res.json({ success: true, id: result.rows[0].id })
    } catch (err) {
        console.log('TASKS POST:', err)
        res.status(500).json({ error: 'Ошибка создания задачи' })
    }
})

router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const {
            title, description, responsible, deadline, priority,
            status, project_id, work_type, stage,
            volume_plan, volume_fact, volume_unit, progress_report, photo
        } = req.body

        await pool.query(`
            UPDATE tasks SET
                title=$1, description=$2, responsible=$3, deadline=$4, priority=$5,
                status=$6, project_id=$7, work_type=$8, stage=$9,
                volume_plan=$10, volume_fact=$11, volume_unit=$12, progress_report=$13,
                photo=COALESCE($14, photo)
            WHERE id=$15
        `, [
            title, description, responsible, deadline || null, priority,
            status, project_id || null, work_type, stage,
            volume_plan || null, volume_fact || null, volume_unit || 'м³',
            progress_report, photo || null, req.params.id
        ])

        res.json({ success: true })
    } catch (err) {
        console.log('TASKS PUT:', err)
        res.status(500).json({ error: 'Ошибка обновления' })
    }
})

router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        await pool.query('DELETE FROM tasks WHERE id=$1', [req.params.id])
        await redisClient.del('dashboard')
        res.json({ success: true })
    } catch (err) {
        console.log('TASKS DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

// --- Фотографии задач ---

router.post('/:id/photos', authMiddleware, upload.single('photo'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'Файл не получен' })

        await pool.query(
            'INSERT INTO task_photos (task_id, filename) VALUES ($1, $2)',
            [req.params.id, req.file.filename]
        )
        await pool.query(
            'UPDATE tasks SET photo=$1 WHERE id=$2',
            [req.file.filename, req.params.id]
        )

        res.json({ success: true, filename: req.file.filename })
    } catch (err) {
        console.log('TASK PHOTO POST:', err)
        res.status(500).json({ error: 'Ошибка загрузки фото' })
    }
})

router.delete('/:taskId/photos/:photoId', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT filename FROM task_photos WHERE id=$1 AND task_id=$2',
            [req.params.photoId, req.params.taskId]
        )
        if (result.rows.length) {
            const filepath = `uploads/${result.rows[0].filename}`
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath)
        }

        await pool.query('DELETE FROM task_photos WHERE id=$1', [req.params.photoId])
        res.json({ success: true })
    } catch (err) {
        console.log('TASK PHOTO DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления фото' })
    }
})

// Общий эндпоинт загрузки фото (обратная совместимость)
router.post('/upload', authMiddleware, upload.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Файл не получен' })
    res.json({ file: req.file.filename })
})

module.exports = router
