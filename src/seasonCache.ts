import type { RawSeasonPayload, SleeperLeague, SleeperMatchup } from './sleeperHistory'

const LEAGUE_META_PREFIX = 'fh-lg-v1:'
const SEASON_PAYLOAD_PREFIX = 'fh-season-v1:'
const INDEX_KEY = 'fh-season-index-v1'
const MAX_CACHED_SEASONS = 45

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function slimMatchup(m: SleeperMatchup): SleeperMatchup {
  const slim: SleeperMatchup = {
    roster_id: m.roster_id,
    matchup_id: m.matchup_id,
    points: m.points,
  }
  if (typeof m.custom_points === 'number' && Number.isFinite(m.custom_points)) {
    slim.custom_points = m.custom_points
  }
  return slim
}

function slimCompletedPayload(payload: RawSeasonPayload): RawSeasonPayload {
  const weeks: Record<number, SleeperMatchup[]> = {}
  for (const [wk, list] of Object.entries(payload.weeks)) {
    weeks[Number(wk)] = list.map(slimMatchup)
  }
  return {
    ...payload,
    liveWeek: null,
    weeks,
  }
}

function touchSeasonIndex(leagueId: string): string[] {
  try {
    const raw = window.localStorage.getItem(INDEX_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    const prev = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    const next = [leagueId, ...prev.filter((id) => id !== leagueId)]
    const evicted = next.slice(MAX_CACHED_SEASONS)
    const kept = next.slice(0, MAX_CACHED_SEASONS)
    for (const oldId of evicted) {
      window.localStorage.removeItem(`${SEASON_PAYLOAD_PREFIX}${oldId}`)
      window.localStorage.removeItem(`${LEAGUE_META_PREFIX}${oldId}`)
    }
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(kept))
    return kept
  } catch {
    return []
  }
}

export function readCachedLeagueMeta(leagueId: string): SleeperLeague | null {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(`${LEAGUE_META_PREFIX}${leagueId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SleeperLeague
    return parsed?.league_id === leagueId && parsed.status === 'complete' ? parsed : null
  } catch {
    return null
  }
}

export function writeCachedLeagueMeta(league: SleeperLeague): void {
  if (!canUseStorage() || league.status !== 'complete') return
  try {
    window.localStorage.setItem(`${LEAGUE_META_PREFIX}${league.league_id}`, JSON.stringify(league))
  } catch {
    // Ignore storage quota errors
  }
}

export function readCachedCompletedSeason(leagueId: string): RawSeasonPayload | null {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(`${SEASON_PAYLOAD_PREFIX}${leagueId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RawSeasonPayload
    if (parsed?.league?.league_id !== leagueId || parsed.league.status !== 'complete') return null
    touchSeasonIndex(leagueId)
    return parsed
  } catch {
    return null
  }
}

export function writeCachedCompletedSeason(payload: RawSeasonPayload): void {
  if (!canUseStorage() || payload.league.status !== 'complete') return
  const slim = slimCompletedPayload(payload)
  const key = `${SEASON_PAYLOAD_PREFIX}${payload.league.league_id}`
  try {
    window.localStorage.setItem(key, JSON.stringify(slim))
    writeCachedLeagueMeta(payload.league)
    touchSeasonIndex(payload.league.league_id)
  } catch {
    // Evict oldest half of cached seasons if localStorage quota is tight
    try {
      const kept = touchSeasonIndex(payload.league.league_id)
      for (const oldId of kept.slice(Math.floor(kept.length / 2))) {
        window.localStorage.removeItem(`${SEASON_PAYLOAD_PREFIX}${oldId}`)
        window.localStorage.removeItem(`${LEAGUE_META_PREFIX}${oldId}`)
      }
      window.localStorage.setItem(key, JSON.stringify(slim))
    } catch {
      // Ignore if storage is disabled
    }
  }
}
