require('dotenv').config()

const express  = require('express')
const cors     = require('cors')
const app      = express()

// Глобальные обработчики неожиданных ошибок
process.on('uncaughtException',  err => console.log('UNCAUGHT:', err))
process.on('unhandledRejection', err => console.log('PROMISE ERROR:', err))

// CORS: разрешаем только доверенный источник из .env
const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173'
app.use(cors({ origin: allowedOrigin }))
app.use(express.json())

// Статические файлы загрузок
app.use('/uploads',      express.static('uploads'))
app.use('/uploads/docs', express.static('uploads/docs'))

// Маршруты
const authRouter         = require('./routes/auth')
const projectsRouter     = require('./routes/projects')
const tasksRouter        = require('./routes/tasks')
const materialsRouter    = require('./routes/materials')
const analyticsRouter    = require('./routes/analytics')
const accountingRouter   = require('./routes/accounting')
const documentsRouter    = require('./routes/documents')
const logisticsRouter    = require('./routes/logistics')
const constructionRouter = require('./routes/construction')
const employeesRouter    = require('./routes/employees')
const excelRouter        = require('./routes/excel')
const ksRouter           = require('./routes/ks')
const suggestRouter      = require('./routes/suggest')

app.use('/api',              authRouter)
app.use('/api/projects',     projectsRouter)
app.use('/api/tasks',        tasksRouter)
app.use('/api/materials',    materialsRouter)
app.use('/api',              analyticsRouter)    // /api/dashboard + /api/analytics/*
app.use('/api/accounting',   accountingRouter)
app.use('/api/documents',    documentsRouter)
app.use('/api/logistics',    logisticsRouter)
app.use('/api',              constructionRouter) // permits, briefings, input-control, hidden-works, contracts
app.use('/api/employees',   employeesRouter)
app.use('/api',             excelRouter)    // /api/export/* и /api/import/*
app.use('/api',             ksRouter)       // /api/ks2/* и /api/ks3/*
app.use('/api/suggest',     suggestRouter)  // /api/suggest/address

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`Server started on port ${PORT}`))
