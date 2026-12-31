import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Комнаты и открытки в разработке берём у локального сервера на порту 5300
const target = 'http://localhost:5300'
export default defineConfig({ base: './', plugins: [react()], build: { target: ['es2020', 'chrome87', 'safari14'] }, worker: { format: 'es' }, server: { proxy: { '/api': { target, ws: true, changeOrigin: true, headers: { origin: target } } } } })
