import { shortenBuild, type ShortLink as ApiShortLink } from './api'
import { buildShareUrl, encodeBuild, resolveShareOrigin } from './codec'
import type { BuildState } from './types'

export type ShareKind = 'short' | 'hash'

export interface ShareLink {
  url: string
  kind: ShareKind
}

/**
 * One short link per code per session.
 *
 * The share tab re-renders on every stat change, and the backend is idempotent,
 * so without this the dialog would POST on each keystroke and flicker between
 * the long and short forms.
 */
const resolved = new Map<string, ShareLink>()

export function hashShareUrl(state: BuildState): string {
  return buildShareUrl(state)
}

/**
 * Prefers the tidy `shrtn.xyz/s/<id>` form and falls back to the self-contained
 * `#b=` hash whenever the API is unreachable, so sharing never depends on the
 * backend being up.
 */
export async function shareLinkFor(
  state: BuildState,
  fetchShort: (code: string) => Promise<ApiShortLink> = shortenBuild,
): Promise<ShareLink> {
  const code = encodeBuild(state)
  const cached = resolved.get(code)
  if (cached) return cached

  const fallback: ShareLink = { url: buildShareUrl(state), kind: 'hash' }
  try {
    const { path } = await fetchShort(code)
    if (!path.startsWith('/s/')) throw new Error('unexpected short path')
    const link: ShareLink = {
      url: `${resolveShareOrigin(window.location.href)}${path}`,
      kind: 'short',
    }
    resolved.set(code, link)
    return link
  } catch {
    // Offline backend, a blocked request or a rejected code all land here.
    return fallback
  }
}

/** Test seam: the map is module level so a fresh build must not reuse a stale id. */
export function clearShareLinkCache() {
  resolved.clear()
}
