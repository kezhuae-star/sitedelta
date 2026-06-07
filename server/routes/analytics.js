const express        = require('express')
const router         = express.Router()
const pool           = require('../db')
const authMiddleware = require('../middleware/auth')
const redisClient    = require('../redis')

// --- ДАШБОРД (с кэшированием Redis) ---
router.get('/dashboard', authMiddleware, async (req, res) => {
    try {
        const cached = await redisClient.get('dashboard')
        if (cached) return res.json(JSON.parse(cached))

        const [projects, tasks, materials, taskStats, projectStats] = await Promise.all([
            pool.query('SELECT COUNT(*) FROM projects'),
            pool.query('SELECT COUNT(*) FROM tasks'),
            pool.query('SELECT COUNT(*) FROM materials'),
            pool.query('SELECT status, COUNT(*) as count FROM tasks    GROUP BY status'),
            pool.query('SELECT status, COUNT(*) as count FROM projects GROUP BY status'),
        ])

        const data = {
            projects:     Number(projects.rows[0].count),
            tasks:        Number(tasks.rows[0].count),
            materials:    Number(materials.rows[0].count),
            users:        0,
            taskStats:    taskStats.rows,
            projectStats: projectStats.rows,
        }

        await redisClient.setEx('dashboard', 60, JSON.stringify(data))
        res.json(data)
    } catch (err) {
        console.log('DASHBOARD:', err)
        res.status(500).json({ error: 'Dashboard error' })
    }
})

// --- ЗАГРУЖЕННОСТЬ СОТРУДНИКОВ ---
router.get('/analytics/workload', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT responsible, status, priority, COUNT(*) as count
            FROM tasks
            WHERE responsible IS NOT NULL AND responsible != '' AND status != 'Выполнено'
            GROUP BY responsible, status, priority
            ORDER BY responsible
        `)

        const WEIGHTS = { 'Высокий': 3, 'Средний': 2, 'Низкий': 1 }
        const map = {}

        for (const row of result.rows) {
            const name = row.responsible
            if (!map[name]) map[name] = { responsible: name, total: 0, score: 0, byPriority: {} }
            const count  = Number(row.count)
            const weight = WEIGHTS[row.priority] || 1
            map[name].total += count
            map[name].score += count * weight
            map[name].byPriority[row.priority] = (map[name].byPriority[row.priority] || 0) + count
        }

        const workload = Object.values(map).sort((a, b) => b.score - a.score)
        const maxScore = workload[0]?.score || 1

        for (const w of workload) {
            const pct = w.score / maxScore
            if      (pct >= 0.75) w.level = 'Перегружен'
            else if (pct >= 0.4)  w.level = 'Нормальная'
            else                  w.level = 'Низкая'
        }

        res.json(workload)
    } catch (err) {
        console.log('WORKLOAD:', err)
        res.status(500).json({ error: 'Ошибка расчёта загруженности' })
    }
})

// --- ПРОГНОЗ ЗАВЕРШЕНИЯ ПРОЕКТОВ ---
// Скорость рассчитывается на основе реальной даты начала проекта.
// Если start_date не задан, используется 30-дневное окно как запасной вариант.
router.get('/analytics/forecast', authMiddleware, async (req, res) => {
    try {
        const projects = await pool.query('SELECT id, name, status, start_date FROM projects')
        const forecast = []

        for (const project of projects.rows) {
            const tasks = await pool.query(
                'SELECT status, deadline FROM tasks WHERE project_id = $1',
                [project.id]
            )

            const total = tasks.rows.length

            if (total === 0) {
                forecast.push({
                    project_id: project.id, project_name: project.name,
                    status: project.status, total: 0, done: 0, progress_pct: 0,
                    forecast_date: null, risk: 'Нет задач'
                })
                continue
            }

            const done      = tasks.rows.filter(t => t.status === 'Выполнено').length
            const remaining = total - done
            const progress_pct = Math.round((done / total) * 100)

            const deadlines = tasks.rows
                .filter(t => t.status !== 'Выполнено' && t.deadline)
                .map(t => new Date(t.deadline))
                .sort((a, b) => a - b)

            const nearest_deadline = deadlines[0] || null
            let forecast_date = null
            let risk = 'Нормальный'

            if (remaining === 0) {
                risk = 'Завершён'
            } else if (done > 0) {
                // Реальный elapsed — от даты начала проекта до сегодня
                const startDate  = project.start_date ? new Date(project.start_date) : null
                const elapsedDays = startDate
                    ? Math.max(Math.ceil((Date.now() - startDate) / (1000 * 60 * 60 * 24)), 1)
                    : 30

                const velocity = done / elapsedDays
                const daysLeft = velocity > 0 ? Math.ceil(remaining / velocity) : 999

                forecast_date = new Date()
                forecast_date.setDate(forecast_date.getDate() + daysLeft)
                forecast_date = forecast_date.toISOString().split('T')[0]

                if (nearest_deadline && new Date(forecast_date) > new Date(nearest_deadline)) {
                    risk = 'Высокий — прогноз позже дедлайна'
                } else if (daysLeft > 60) {
                    risk = 'Средний'
                }
            } else {
                risk = 'Не начат'
            }

            forecast.push({
                project_id: project.id, project_name: project.name,
                status: project.status, total, done, remaining, progress_pct,
                nearest_deadline: nearest_deadline
                    ? nearest_deadline.toISOString().split('T')[0] : null,
                forecast_date, risk
            })
        }

        res.json(forecast)
    } catch (err) {
        console.log('FORECAST:', err)
        res.status(500).json({ error: 'Ошибка прогноза' })
    }
})

// --- АВТОМАТИЧЕСКАЯ РАССТАНОВКА ПРИОРИТЕТОВ ---
router.get('/analytics/priority-score', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, title, status, priority, deadline, responsible
            FROM tasks
            WHERE status != 'Выполнено'
            ORDER BY id DESC
        `)

        const now    = new Date()
        const scored = []

        for (const task of result.rows) {
            let score   = 0
            const reasons = []

            if (task.deadline) {
                const diff = Math.ceil((new Date(task.deadline) - now) / (1000 * 60 * 60 * 24))
                if      (diff < 0) { score += 50; reasons.push(`Просрочено на ${Math.abs(diff)} дн.`) }
                else if (diff < 3) { score += 30; reasons.push(`Дедлайн через ${diff} дн.`) }
                else if (diff < 7) { score += 15; reasons.push(`Дедлайн через ${diff} дн.`) }
            }

            if (task.priority === 'Высокий')  { score += 20; reasons.push('Высокий приоритет') }
            if (task.priority === 'Средний')  { score += 10; reasons.push('Средний приоритет') }
            if (task.status   === 'В процессе') { score += 5; reasons.push('Уже в работе') }

            const recommended =
                score >= 50 ? 'Высокий' :
                score >= 20 ? 'Средний' : 'Низкий'

            scored.push({
                id: task.id, title: task.title,
                status: task.status, current_priority: task.priority,
                recommended_priority: recommended, score, reasons,
                deadline: task.deadline ? new Date(task.deadline).toISOString().split('T')[0] : null,
                responsible:    task.responsible,
                needs_attention: recommended !== task.priority
            })
        }

        scored.sort((a, b) => b.score - a.score)
        res.json(scored)
    } catch (err) {
        console.log('PRIORITY SCORE:', err)
        res.status(500).json({ error: 'Ошибка расчёта приоритетов' })
    }
})

// --- REDIS BENCHMARK ---
router.get('/analytics/redis-benchmark', authMiddleware, async (req, res) => {
    try {
        const CACHE_KEY = 'benchmark:dashboard'
        const results   = {}

        const dbStart = Date.now()
        const dbResult = await pool.query(`
            SELECT
                (SELECT COUNT(*) FROM projects) AS projects,
                (SELECT COUNT(*) FROM tasks)     AS tasks,
                (SELECT COUNT(*) FROM materials) AS materials
        `)
        results.db_ms   = Date.now() - dbStart
        results.db_data = dbResult.rows[0]

        await redisClient.del(CACHE_KEY)
        const missStart = Date.now()
        await redisClient.get(CACHE_KEY)
        await redisClient.setEx(CACHE_KEY, 60, JSON.stringify(results.db_data))
        results.cache_miss_ms = Date.now() - missStart

        const hitStart = Date.now()
        const cached = await redisClient.get(CACHE_KEY)
        results.cache_hit_ms = Date.now() - hitStart
        results.cache_data   = JSON.parse(cached)

        results.speedup_x = results.db_ms > 0
            ? (results.db_ms / Math.max(results.cache_hit_ms, 1)).toFixed(1)
            : '∞'

        res.json(results)
    } catch (err) {
        console.log('BENCHMARK:', err)
        res.status(500).json({ error: 'Ошибка замеров' })
    }
})

module.exports = router
