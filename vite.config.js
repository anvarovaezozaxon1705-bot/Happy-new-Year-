import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Комнаты и открытки в разработке берём у локального сервера на порту 5300
const target = 'http://localhost:5300'
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, server: { proxy: { '/api': { target, ws: true, changeOrigin: true, headers: { origin: target } } } } })
