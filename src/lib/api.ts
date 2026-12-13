import type { BuildState } from './types'

export interface RemoteBuild {
  id: string
  name: string
  author: string
  description: string
  style: 'loud' | 'stealth'
  difficulties: string[]
  tags: string[]
  weapons: string[]
  build: BuildState
  likes: number
  views: number
  createdAt: string
}

export interface PublishPayload {
  name: string
  author: string
  description: string
  style: 'loud' | 'stealth'
  difficulties: string[]
  tags: string[]
  weapons: string[]
  build: BuildState
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const message = await res.text().catch(() => '')
    throw new Error(message || `HTTP ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const listBuilds = () => request<RemoteBuild[]>('/builds')
export const publishBuild = (payload: PublishPayload) =>
  request<RemoteBuild>('/builds', { method: 'POST', body: JSON.stringify(payload) })
export const likeBuild = (id: string) => request<RemoteBuild>(`/builds/${id}/like`, { method: 'POST' })
export const viewBuild = (id: string) => request<RemoteBuild>(`/builds/${id}/view`, { method: 'POST' })

export interface ShortLink {
  id: string
  path: string
}

/** Trades a full codec string for a short /s/<id> path. Throws when offline. */
export const shortenBuild = (code: string) =>
  request<ShortLink>('/shorten', { method: 'POST', body: JSON.stringify({ code }) })
