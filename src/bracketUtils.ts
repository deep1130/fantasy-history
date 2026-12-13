import type { BracketMatchup, RawSeasonPayload, SleeperMatchup, SleeperRoster } from './sleeperHistory'

export interface ResolvedBracketGame {
  round: number
  matchId: number
  week: number
  weeks: number[]
  t1: number
  t2: number
  p1: number
  p2: number
  t1Won: boolean
  t2Won: boolean
  isTitlePath: boolean
  placementMatch: number | null
  isLiveProj: boolean
}

export interface ResolvedBracketResult {
  games: ResolvedBracketGame[]
  poFinishes: Map<number, number>
  byeRosters: Set<number>
  projectedChampWinner: number | null
}

export function resolveOwnerId(roster: SleeperRoster): string | null {
  if (roster.owner_id) return roster.owner_id
  if (Array.isArray(roster.co_owners) && roster.co_owners.length > 0 && roster.co_owners[0]) {
    return roster.co_owners[0]
  }
  return null
}

export function scoreMatchup(
  m: Pick<SleeperMatchup, 'points' | 'projected_points' | 'custom_points'>,
  useProjected = false,
): number {
  if (useProjected && typeof m.projected_points === 'number' && Number.isFinite(m.projected_points)) {
    return m.projected_points
  }
  if (typeof m.custom_points === 'number' && Number.isFinite(m.custom_points)) {
    return m.custom_points
  }
  return Number(m.points) || 0
}

export function getPlayoffRoundWeeks(
  round: number,
  maxRound: number,
  playoffWeekStart: number,
  roundType: number,
): number[] {
  if (roundType === 2) {
    const start = playoffWeekStart + (round - 1) * 2
    return [start, start + 1]
  }
  if (roundType === 1 && round === maxRound && maxRound > 0) {
    const start = playoffWeekStart + (round - 1)
    return [start, start + 1]
  }
  return [playoffWeekStart + (round - 1)]
}

function traceTitleMatchIds(bracket: BracketMatchup[]): Set<number> | null {
  const hasFromLinks = bracket.some((b) => b.t1_from != null || b.t2_from != null)
  if (!hasFromLinks) return null

  const champ =
    bracket.find((b) => b.p === 1) ??
    [...bracket]
      .filter((b) => b.p == null)
      .sort((a, b) => b.r - a.r || a.m - b.m)[0]
  if (!champ) return null

  const byMatchId = new Map(bracket.map((b) => [b.m, b]))
  const titleIds = new Set<number>()
  const stack = [champ.m]

  while (stack.length > 0) {
    const mId = stack.pop()!
    if (titleIds.has(mId)) continue
    titleIds.add(mId)
    const node = byMatchId.get(mId)
    if (!node) continue
    if (typeof node.t1_from?.w === 'number') stack.push(node.t1_from.w)
    if (typeof node.t2_from?.w === 'number') stack.push(node.t2_from.w)
  }
  return titleIds
}

export function resolveSeasonBracket(
  raw: RawSeasonPayload,
  includeLiveWeek: boolean,
): ResolvedBracketResult {
  const { league, bracket, weeks, playoffWeekStart, liveWeek } = raw
  const poFinishes = new Map<number, number>()
  const byeRosters = new Set<number>()
  const games: ResolvedBracketGame[] = []

  if (!bracket.length) {
    return { games, poFinishes, byeRosters, projectedChampWinner: null }
  }

  for (const place of [1, 3, 5]) {
    const pm = bracket.find((b) => b.p === place)
    if (pm) {
      if (pm.w != null) poFinishes.set(pm.w, place)
      if (pm.l != null) poFinishes.set(pm.l, place + 1)
    }
  }

  const maxRound = bracket.reduce((mx, b) => Math.max(mx, Number(b.r) || 0), 0)
  const roundType = Number(league.settings?.playoff_round_type) || 0
  const tracedTitleIds = traceTitleMatchIds(bracket)

  const round1Participants = new Set<number>()
  for (const bm of bracket) {
    if (bm.r === 1) {
      if (bm.t1 != null) round1Participants.add(bm.t1)
      if (bm.t2 != null) round1Participants.add(bm.t2)
    }
  }

  const sortedBracket = [...bracket].sort((a, b) => a.r - b.r || a.m - b.m)
  const eliminatedFromTitle = new Set<number>()
  let projectedChampWinner: number | null = null

  for (const bm of sortedBracket) {
    const isTracedTitle =
      tracedTitleIds != null
        ? tracedTitleIds.has(bm.m)
        : (bm.p == null || bm.p === 1) &&
          (bm.t1 == null || !eliminatedFromTitle.has(bm.t1)) &&
          (bm.t2 == null || !eliminatedFromTitle.has(bm.t2))

    if (isTracedTitle && bm.r === 2 && round1Participants.size > 0) {
      if (bm.t1 != null && !round1Participants.has(bm.t1)) byeRosters.add(bm.t1)
      if (bm.t2 != null && !round1Participants.has(bm.t2)) byeRosters.add(bm.t2)
    }

    if (bm.t1 == null || bm.t2 == null) continue

    const roundWeeks = getPlayoffRoundWeeks(bm.r, maxRound, playoffWeekStart, roundType)
    const activeWeeks = roundWeeks.filter((w) => includeLiveWeek || liveWeek == null || w !== liveWeek)
    if (activeWeeks.length === 0) continue

    let p1 = 0
    let p2 = 0
    let matchedAny = false
    let usedLive = false
    let lastActiveWeek = activeWeeks[0]

    for (const w of activeWeeks) {
      const isLiveProj = includeLiveWeek && liveWeek != null && w === liveWeek
      const ms = weeks[w] || []
      const m1 = ms.find((x) => x.roster_id === bm.t1)
      const m2 = ms.find((x) => x.roster_id === bm.t2)
      if (!m1 || !m2) continue
      const s1 = scoreMatchup(m1, isLiveProj)
      const s2 = scoreMatchup(m2, isLiveProj)
      if (s1 <= 0 && s2 <= 0) continue
      p1 += s1
      p2 += s2
      matchedAny = true
      lastActiveWeek = w
      if (isLiveProj) usedLive = true
    }

    if (!matchedAny || (p1 <= 0 && p2 <= 0)) {
      if (bm.l != null && isTracedTitle) eliminatedFromTitle.add(bm.l)
      continue
    }

    const t1Won = bm.w != null ? bm.w === bm.t1 : p1 >= p2
    const t2Won = bm.w != null ? bm.w === bm.t2 : p2 > p1
    const loserId = t1Won ? bm.t2 : bm.t1
    const winnerId = t1Won ? bm.t1 : bm.t2

    if (isTracedTitle) {
      eliminatedFromTitle.add(loserId)
    }

    if (usedLive && bm.w == null && bm.p != null) {
      if (bm.p === 1 || bm.p === 3 || bm.p === 5) {
        poFinishes.set(winnerId, bm.p)
        poFinishes.set(loserId, bm.p + 1)
        if (bm.p === 1) projectedChampWinner = winnerId
      }
    }

    games.push({
      round: bm.r,
      matchId: bm.m,
      week: lastActiveWeek,
      weeks: activeWeeks,
      t1: bm.t1,
      t2: bm.t2,
      p1,
      p2,
      t1Won,
      t2Won,
      isTitlePath: isTracedTitle,
      placementMatch: bm.p ?? null,
      isLiveProj: usedLive,
    })
  }

  return { games, poFinishes, byeRosters, projectedChampWinner }
}

/**
 * Computes cusp-smoothed expected median wins (0..1) via logistic smoothing
 * centered so sum(medXW) === targetWinsSum (preserving exact zero-sum league luck).
 */
export function computeSmoothMedianXw(points: number[], targetWinsSum: number): number[] {
  const n = points.length
  if (n < 2) return points.map(() => 0.5)
  const mean = points.reduce((s, p) => s + p, 0) / n
  const variance = points.reduce((s, p) => s + (p - mean) ** 2, 0) / n
  const std = Math.max(Math.sqrt(variance), mean * 0.05, 1)
  const scale = Math.max(0.35 * std, 0.5)

  let lo = Math.min(...points) - 12 * scale
  let hi = Math.max(...points) + 12 * scale
  for (let iter = 0; iter < 24; iter++) {
    const mid = 0.5 * (lo + hi)
    let sum = 0
    for (let i = 0; i < n; i++) {
      sum += 1 / (1 + Math.exp(-(points[i] - mid) / scale))
    }
    if (sum > targetWinsSum) lo = mid
    else hi = mid
  }
  const center = 0.5 * (lo + hi)
  return points.map((p) => 1 / (1 + Math.exp(-(p - center) / scale)))
}
