const express        = require('express')
const router         = express.Router()
const fs             = require('fs')
const multer         = require('multer')
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')

const docStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = 'uploads/docs'
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
        cb(null, dir)
    },
    filename: (req, file, cb) => {
        const safeName = Date.now() + '_' + file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')
        cb(null, safeName)
    }
})
const uploadDoc = multer({ storage: docStorage, limits: { fileSize: 50 * 1024 * 1024 } })

router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT d.*, p.name AS project_name
            FROM documents d
            LEFT JOIN projects p ON d.project_id = p.id
            ORDER BY d.created_at DESC
        `)
        res.json(result.rows)
    } catch (err) {
        console.log('DOCS GET:', err)
        res.status(500).json({ error: 'Ошибка загрузки документов' })
    }
})

router.post('/', authMiddleware, uploadDoc.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'Файл не получен' })

        const { name, category, description, project_id } = req.body
        await pool.query(`
            INSERT INTO documents (name, original_name, filename, category, description, project_id, size)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
            name || req.file.originalname,
            req.file.originalname,
            req.file.filename,
            category || 'Прочее',
            description || null,
            project_id || null,
            req.file.size
        ])
        res.json({ success: true })
    } catch (err) {
        console.log('DOCS POST:', err)
        res.status(500).json({ error: 'Ошибка загрузки документа' })
    }
})

router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query('SELECT filename FROM documents WHERE id = $1', [req.params.id])
        if (result.rows.length) {
            const filepath = `uploads/docs/${result.rows[0].filename}`
            if (fs.existsSync(filepath)) fs.unlinkSync(filepath)
        }
        await pool.query('DELETE FROM documents WHERE id = $1', [req.params.id])
        res.json({ success: true })
    } catch (err) {
        console.log('DOCS DELETE:', err)
        res.status(500).json({ error: 'Ошибка удаления' })
    }
})

module.exports = router
