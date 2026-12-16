import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// «برايم تيم» — تطبيق فريق العمل من برايم فيو، يُنشر على GitHub Pages تحت /primeteam/
// 404.html نسخة من index.html: أي رابط داخلي (مثل /primeteam/join) يفتح التطبيق نفسه
export default defineConfig({
  base: '/primeteam/',
  plugins: [react(), { name: 'spa-404', closeBundle() { copyFileSync(resolve('dist/index.html'), resolve('dist/404.html')) } }],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 700 },
})
