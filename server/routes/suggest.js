/**
 * GET /api/suggest/address?q=...
 *   DaData (если DADATA_KEY задан) → Nominatim (фолбэк)
 *
 * GET /api/suggest/party?q=...
 *   Поиск компании по ИНН или названию через DaData ЕГРЮЛ
 *   Требует DADATA_KEY в .env
 */
const express        = require('express')
const router         = express.Router()
const authMiddleware = require('../middleware/auth')

// ══════════════════════════════════════════════════════════════════
//  АДРЕСА
// ══════════════════════════════════════════════════════════════════

async function fromDadata(q, key) {
    const response = await fetch(
        'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address',
        {
            method:  'POST',
            headers: {
                'Content-Type':  'application/json',
                'Accept':        'application/json',
                'Authorization': `Token ${key}`,
            },
            body: JSON.stringify({
                query:          q,
                count:          7,
                locations:      [{ region: 'Иркутская' }],
                restrict_value: false,
            }),
        }
    )
    if (!response.ok) throw new Error(`DaData HTTP ${response.status}`)
    const data = await response.json()
    return (data.suggestions || []).map(s => ({
        value: s.value,
        lat:   s.data?.geo_lat ? parseFloat(s.data.geo_lat) : null,
        lng:   s.data?.geo_lon ? parseFloat(s.data.geo_lon) : null,
    }))
}

async function fromNominatim(q) {
    const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
        q,
        format:            'json',
        limit:             '8',
        'accept-language': 'ru',
        countrycodes:      'ru',
        addressdetails:    '0',
    })
    const response = await fetch(url, {
        headers: { 'User-Agent': 'DeltaERP/1.0 (diploma project)' },
    })
    if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`)
    const data = await response.json()
    return data.map(item => ({
        value: item.display_name,
        lat:   item.lat ? parseFloat(item.lat) : null,
        lng:   item.lon ? parseFloat(item.lon) : null,
    }))
}

router.get('/address', authMiddleware, async (req, res) => {
    const q = (req.query.q || '').trim()
    if (!q || q.length < 2) return res.json([])

    const key = process.env.DADATA_KEY
    if (key) {
        try {
            const results = await fromDadata(q, key)
            if (results.length > 0) return res.json(results)
        } catch (err) {
            console.log('DaData address error, falling back to Nominatim:', err.message)
        }
    }

    try {
        const results = await fromNominatim(q)
        return res.json(results)
    } catch (err) {
        console.log('Nominatim error:', err.message)
        return res.json([])
    }
})

// ══════════════════════════════════════════════════════════════════
//  КОМПАНИИ (ЕГРЮЛ / ФНС)
// ══════════════════════════════════════════════════════════════════

function mapParty(suggestions) {
    return suggestions.map(s => ({
        inn:           s.data?.inn  || '',
        kpp:           s.data?.kpp  || '',
        ogrn:          s.data?.ogrn || '',
        name:          s.data?.name?.short_with_opf || s.data?.name?.full_with_opf || s.value || '',
        name_full:     s.data?.name?.full_with_opf  || '',
        address:       s.data?.address?.value        || '',
        director_name: s.data?.management?.name      || '',
        director_post: s.data?.management?.post      || '',
        status:        s.data?.state?.status         || '',   // ACTIVE | LIQUIDATING | LIQUIDATED
        type:          s.data?.type                  || '',   // LEGAL | INDIVIDUAL
        reg_date:      s.data?.state?.registration_date || null,
    }))
}

/** Точный поиск по ИНН/ОГРН через findById */
async function partyById(query, key) {
    const res = await fetch(
        'https://suggestions.dadata.ru/suggestions/api/4_1/rs/findById/party',
        {
            method:  'POST',
            headers: {
                'Content-Type':  'application/json',
                'Accept':        'application/json',
                'Authorization': `Token ${key}`,
            },
            body: JSON.stringify({ query, count: 5 }),
        }
    )
    if (!res.ok) throw new Error(`DaData findById HTTP ${res.status}`)
    const data = await res.json()
    return mapParty(data.suggestions || [])
}

/** Поиск по названию */
async function partySuggest(query, key) {
    const res = await fetch(
        'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/party',
        {
            method:  'POST',
            headers: {
                'Content-Type':  'application/json',
                'Accept':        'application/json',
                'Authorization': `Token ${key}`,
            },
            body: JSON.stringify({ query, count: 7 }),
        }
    )
    if (!res.ok) throw new Error(`DaData suggest/party HTTP ${res.status}`)
    const data = await res.json()
    return mapParty(data.suggestions || [])
}

/**
 * GET /api/suggest/party?q=ИНН_или_название
 * Если q — 10/12 цифр → ищет по ИНН (findById), иначе — по названию (suggest)
 */
router.get('/party', authMiddleware, async (req, res) => {
    const q = (req.query.q || '').trim()
    if (!q || q.length < 2) return res.json([])

    const key = process.env.DADATA_KEY
    if (!key) {
        return res.status(503).json({
            error: 'DADATA_KEY не задан в server/.env — поиск по ЕГРЮЛ недоступен',
        })
    }

    try {
        const isInn = /^\d{10,12}$/.test(q.replace(/\s/g, ''))
        const results = isInn ? await partyById(q, key) : await partySuggest(q, key)
        return res.json(results)
    } catch (err) {
        console.log('DaData party error:', err.message)
        return res.json([])
    }
})

module.exports = router
