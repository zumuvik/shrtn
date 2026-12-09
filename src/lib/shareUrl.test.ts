import { describe, expect, it } from 'vitest'
import { resolveShareOrigin } from './codec'

describe('resolveShareOrigin', () => {
  it('keeps the public origin as-is', () => {
    expect(resolveShareOrigin('https://shrtn.xyz/#b=abc')).toBe('https://shrtn.xyz')
  })

  it('replaces loopback origins with the public origin', () => {
    expect(resolveShareOrigin('http://127.0.0.1:8081/#b=abc')).toBe('https://shrtn.xyz')
    expect(resolveShareOrigin('http://localhost:5173/#b=abc')).toBe('https://shrtn.xyz')
    expect(resolveShareOrigin('http://[::1]:8081/#b=abc')).toBe('https://shrtn.xyz')
  })

  it('keeps non-loopback private hosts for self-hosting', () => {
    expect(resolveShareOrigin('http://192.168.1.10:8081/#b=abc')).toBe('http://192.168.1.10:8081')
  })
})
