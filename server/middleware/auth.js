const jwt = require('jsonwebtoken')

module.exports = function (req, res, next) {

    const authHeader =
        req.headers.authorization

    if (!authHeader) {

        return res.status(401).json({
            message: 'Нет доступа'
        })
    }

    const token =
        authHeader.split(' ')[1]

    if (!token) {

        return res.status(401).json({
            message: 'Нет токена'
        })
    }

    try {

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        )

        req.user = decoded

        next()

    } catch (e) {

        console.log('JWT ERROR:', e)

        res.status(401).json({
            message: 'Неверный токен'
        })
    }
}