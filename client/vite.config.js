import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

export default defineConfig({
    plugins: [
        vue(),
        vueDevTools(),
    ],

    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },

    server: {
        // Проксируем API и uploads на бэкенд.
        // Это позволяет Service Worker (работающему на localhost:5173)
        // перехватывать запросы /api/* и /uploads/*, которые SW
        // видит как same-origin и может кэшировать.
        proxy: {
            '/api':     { target: 'http://localhost:3000', changeOrigin: true },
            '/uploads': { target: 'http://localhost:3000', changeOrigin: true },
        },
    },
})
