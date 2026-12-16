import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import manifestRaw from '../public/manifest.webmanifest?raw'

// PWA 설치 기반(W03-1-1a): manifest 필수 값, 아이콘 파일, index.html 연결
const manifest = JSON.parse(manifestRaw) as {
  name: string
  short_name: string
  start_url: string
  scope: string
  display: string
  theme_color: string
  background_color: string
  icons: { src: string; sizes: string; type: string; purpose?: string }[]
}

const iconFiles = Object.keys(import.meta.glob('../public/icons/*.png'))

describe('PWA manifest', () => {
  it('이름·시작 URL·표시 방식이 있다', () => {
    expect(manifest.name).toBeTruthy()
    expect(manifest.short_name).toBeTruthy()
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('192·512 아이콘과 maskable 아이콘을 갖고, 파일이 실제로 있다', () => {
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    for (const icon of manifest.icons) {
      expect(iconFiles).toContain(`../public${icon.src}`)
    }
  })
})

describe('index.html PWA 연결', () => {
  it('manifest·apple-touch-icon·theme-color를 연결한다', () => {
    expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest" />')
    expect(indexHtml).toContain('<meta name="theme-color"')
    expect(iconFiles).toContain('../public/icons/apple-touch-icon.png')
    expect(indexHtml).toContain('href="/icons/apple-touch-icon.png"')
    expect(indexHtml).toContain('name="apple-mobile-web-app-capable"')
  })
})
