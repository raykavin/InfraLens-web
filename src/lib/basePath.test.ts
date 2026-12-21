import { afterEach, describe, expect, it } from 'vitest'
import { apiUrl } from '@/api/client'
import { appPath, basePath, routerBasename } from './basePath'

function serveUnder(href: string) {
  const base = document.createElement('base')
  base.setAttribute('href', href)
  document.head.prepend(base)
}

afterEach(() => {
  document.querySelectorAll('base').forEach((b) => b.remove())
})

describe('base path', () => {
  it('is the site root without a base element', () => {
    expect(basePath()).toBe('/')
    expect(appPath('/login')).toBe('/login')
    expect(routerBasename()).toBe('/')
    expect(apiUrl('/servers')).toBe('/api/v1/servers')
  })

  it('follows the prefix a proxy serves the app under', () => {
    serveUnder('/infra/9c68/')
    expect(appPath('/login')).toBe('/infra/9c68/login')
    expect(appPath('sw.js')).toBe('/infra/9c68/sw.js')
    expect(routerBasename()).toBe('/infra/9c68')
    expect(apiUrl('/events')).toBe('/infra/9c68/api/v1/events')
  })

  it('never takes a base that could point at another site', () => {
    for (const href of ['//evil.example/', 'https://evil.example/', '/a/../b/', '/no-slash', 'javascript:alert(1)']) {
      document.querySelectorAll('base').forEach((b) => b.remove())
      serveUnder(href)
      expect(basePath(), href).toBe('/')
    }
  })
})
