import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
  server: {
    // 개발 중 /api 요청을 로컬 Spring으로 전달 → 같은 주소처럼 동작해 CORS 설정 불필요
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
