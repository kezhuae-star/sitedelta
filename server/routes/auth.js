const express      = require('express')
const router       = express.Router()
const bcrypt       = require('bcrypt')
const jwt          = require('jsonwebtoken')
const pool         = require('../db')
const authMiddleware = require('../middleware/auth')

// Simple in-memory rate limiter for login (no extra packages needed)
const loginAttempts = new Map()

function rateLimitLogin(req, res, next) {
    const ip       = req.ip
    const now      = Date.now()
    const windowMs = 15 * 60 * 1000 // 15 minutes
    const max      = 10

    const attempts = (loginAttempts.get(ip) || []).filter(t => now - t < windowMs)
    if (attempts.length >= max) {
        return res.status(429).json({ message: 'Слишком много попыток. Попробуйте через 15 минут.' })
    }
    attempts.push(now)
    loginAttempts.set(ip, attempts)
    next()
}

router.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body
        if (!username || !password) {
            return res.status(400).json({ message: 'Имя пользователя и пароль обязательны' })
        }
        const hash   = await bcrypt.hash(password, 10)
        const result = await pool.query(
            'INSERT INTO users (username, password) VALUES ($1, $2) RETURNING id, username',
            [username, hash]
        )
        res.json(result.rows[0])
    } catch (err) {
        console.log('REGISTER:', err)
        res.status(500).json({ message: 'Ошибка регистрации' })
    }
})

router.post('/login', rateLimitLogin, async (req, res) => {
    try {
        const { username, password } = req.body
        if (!username || !password) {
            return res.status(400).json({ message: 'Введите логин и пароль' })
        }
        const result = await pool.query('SELECT * FROM users WHERE username = $1', [username])
        const user   = result.rows[0]
        if (!user) {
            return res.status(401).json({ message: 'Пользователь не найден' })
        }
        const valid = await bcrypt.compare(password, user.password)
        if (!valid) {
            return res.status(401).json({ message: 'Неверный пароль' })
        }
        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        )
        res.json({ token })
    } catch (err) {
        console.log('LOGIN:', err)
        res.status(500).json({ message: 'Ошибка входа' })
    }
})

router.get('/profile', authMiddleware, (req, res) => {
    res.json({ message: 'Доступ разрешён', user: req.user })
})

router.put('/profile/password', authMiddleware, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body
        if (!oldPassword || !newPassword) {
            return res.status(400).json({ message: 'Укажите старый и новый пароль' })
        }
        const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id])
        const user   = result.rows[0]
        if (!user) return res.status(404).json({ message: 'Пользователь не найден' })

        const valid = await bcrypt.compare(oldPassword, user.password)
        if (!valid) return res.status(401).json({ message: 'Неверный текущий пароль' })

        const hash = await bcrypt.hash(newPassword, 10)
        await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hash, user.id])
        res.json({ success: true })
    } catch (err) {
        console.log('PASSWORD CHANGE:', err)
        res.status(500).json({ message: 'Ошибка смены пароля' })
    }
})

module.exports = router
