import {
  readCachedCompletedSeason,
  readCachedLeagueMeta,
  writeCachedCompletedSeason,
  writeCachedLeagueMeta,
} from './seasonCache'

export interface SleeperLeague {
  league_id: string
  name: string
  season: string
  status: string
  total_rosters: number
  previous_league_id?: string | null
  settings: Record<string, number | string | null>
  scoring_settings: Record<string, number>
  avatar?: string | null
}

export interface SleeperRoster {
  roster_id: number
  owner_id: string | null
  co_owners?: string[] | null
  settings: {
    wins?: number
    losses?: number
    ties?: number
    fpts?: number
    fpts_decimal?: number
    fpts_against?: number
    fpts_against_decimal?: number
  }
}

export interface SleeperUser {
  user_id: string
  display_name: string
  avatar?: string | null
  metadata?: {
    team_name?: string
    avatar?: string
  }
}

export interface SleeperMatchup {
  roster_id: number
  matchup_id: number | null
  points: number
  projected_points?: number
  custom_points?: number | null
  starters?: string[]
  starters_points?: number[]
  players_points?: Record<string, number>
}

interface SleeperProjectionItem {
  player_id: string
  team?: string | null
  stats?: Record<string, number>
}

interface EspnScoreboard {
  events?: Array<{
    competitions?: Array<{
      competitors?: Array<{ team?: { abbreviation?: string } }>
      status?: { period?: number; displayClock?: string; type?: { state?: 'pre' | 'in' | 'post' } }
    }>
  }>
}

const ESPN_TO_SLEEPER_TEAM: Record<string, string> = {
  WSH: 'WAS',
  JAC: 'JAX',
  LA: 'LAR',
}

function normalizeTeam(abbr?: string | null): string | undefined {
  if (!abbr) return undefined
  return ESPN_TO_SLEEPER_TEAM[abbr] ?? abbr
}

function parseClockSeconds(displayClock?: string): number {
  if (!displayClock) return 900
  const m = displayClock.trim().match(/^(\d+):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : 900
}

function scoreStatLine(stats: Record<string, number> | undefined, scoring: Record<string, number>): number {
  if (!stats) return 0
  let total = 0
  let matched = false
  for (const [k, v] of Object.entries(stats)) {
    if (typeof v === 'number' && Number.isFinite(v) && typeof scoring[k] === 'number') {
      total += v * scoring[k]
      matched = true
    }
  }
  if (matched) return Math.max(0, total)
  return Math.max(0, Number(stats.pts_ppr ?? stats.pts_half_ppr ?? stats.pts_std) || 0)
}

export interface BracketMatchup {
  r: number
  m: number
  t1: number | null
  t2: number | null
  w: number | null
  l: number | null
  p?: number
  t1_from?: { w?: number; l?: number }
  t2_from?: { w?: number; l?: number }
}

export interface NflState {
  week: number
  season: string
  season_type: string
  league_season?: string
}

export interface UserLeagueOption {
  league_id: string
  name: string
  season: string
  status: string
  total_rosters: number
  isDynasty: boolean
  hasMedian: boolean
}

export interface RawSeasonPayload {
  league: SleeperLeague
  rosters: SleeperRoster[]
  users: SleeperUser[]
  bracket: BracketMatchup[]
  weeks: Record<number, SleeperMatchup[]>
  playoffWeekStart: number
  regularSeasonWeeks: number
  lastScoredWeek: number
  liveWeek: number | null
  hasMedian: boolean
}

export interface LeagueHistoryData {
  latestLeagueId: string
  leagueName: string
  seasons: RawSeasonPayload[] // newest first
  liveWeekInfo: { season: string; week: number } | null
  lastUpdated: number
}

const SLEEPER_API = 'https://api.sleeper.app/v1'

async function getJson<T>(url: string, signal?: AbortSignal, notFoundMsg?: string): Promise<T> {
  const res = await fetch(url, { signal })
  if (!res.ok) {
    if (res.status === 404 && notFoundMsg) throw new Error(notFoundMsg)
    throw new Error(`Sleeper request failed (${res.status})`)
  }
  return res.json() as Promise<T>
}

export async function fetchUserLeagues(
  usernameOrId: string,
  signal?: AbortSignal,
): Promise<UserLeagueOption[]> {
  const cleaned = usernameOrId.trim().replace(/^@+/, '').trim()
  if (!cleaned) return []

  const user = await getJson<{ user_id?: string; display_name?: string } | null>(
    `${SLEEPER_API}/user/${encodeURIComponent(cleaned)}`,
    signal,
    `Sleeper user "@${cleaned}" not found.`,
  )
  if (!user?.user_id) {
    throw new Error(`Sleeper user "@${cleaned}" not found.`)
  }

  const nflState = await getJson<NflState>(`${SLEEPER_API}/state/nfl`, signal)
  const currentSeason = Number(nflState.league_season || nflState.season) || new Date().getFullYear()
  const yearsToCheck = [currentSeason, currentSeason - 1, currentSeason - 2]

  const catchNonAbort = <T,>(fallback: T) => (err: unknown): T => {
    if (signal?.aborted) throw err
    return fallback
  }

  const seasonLists = await Promise.all(
    yearsToCheck.map((yr) =>
      getJson<SleeperLeague[]>(
        `${SLEEPER_API}/user/${user.user_id}/leagues/nfl/${yr}`,
        signal,
      ).catch(catchNonAbort<SleeperLeague[]>([])),
    ),
  )

  // Track which league IDs are already represented as previous_league_id of a newer active/complete league
  const supersededIds = new Set<string>()
  const picked: UserLeagueOption[] = []
  const seenIds = new Set<string>()

  for (const list of seasonLists) {
    for (const lg of list ?? []) {
      if (!lg?.league_id || seenIds.has(lg.league_id)) continue
      seenIds.add(lg.league_id)

      const isActiveOrComplete = lg.status === 'in_season' || lg.status === 'complete'
      if (!isActiveOrComplete) {
        // Skip pre_draft/drafting shells; their previous_league_id will naturally appear in the prior season list
        continue
      }
      if (supersededIds.has(lg.league_id)) {
        if (lg.previous_league_id) supersededIds.add(lg.previous_league_id)
        continue
      }

      if (lg.previous_league_id) {
        supersededIds.add(lg.previous_league_id)
      }

      picked.push({
        league_id: lg.league_id,
        name: lg.name,
        season: lg.season,
        status: lg.status,
        total_rosters: lg.total_rosters,
        isDynasty: Number(lg.settings?.type) === 2,
        hasMedian: Number(lg.settings?.league_average_match) === 1,
      })
    }
  }

  return picked.sort(
    (a, b) =>
      Number(b.status === 'in_season') - Number(a.status === 'in_season') ||
      Number(b.season) - Number(a.season) ||
      Number(b.isDynasty) - Number(a.isDynasty) ||
      a.name.localeCompare(b.name),
  )
}

async function fetchSingleSeason(
  league: SleeperLeague,
  nflState: NflState,
  signal?: AbortSignal,
): Promise<RawSeasonPayload> {
  if (league.status === 'complete') {
    const cached = readCachedCompletedSeason(league.league_id)
    if (cached) return cached
  }

  const catchNonAbort = <T,>(fallback: T) => (err: unknown): T => {
    if (signal?.aborted) throw err
    return fallback
  }

  const [rosters, users, bracket] = await Promise.all([
    getJson<SleeperRoster[]>(`${SLEEPER_API}/league/${league.league_id}/rosters`, signal),
    getJson<SleeperUser[]>(`${SLEEPER_API}/league/${league.league_id}/users`, signal),
    getJson<BracketMatchup[]>(
      `${SLEEPER_API}/league/${league.league_id}/winners_bracket`,
      signal,
    ).catch(catchNonAbort<BracketMatchup[]>([])),
  ])

  const playoffWeekStart = Number(league.settings?.playoff_week_start) || 15
  const regularSeasonWeeks = Math.max(1, playoffWeekStart - 1)
  const hasMedian = Number(league.settings?.league_average_match) === 1

  const rawLastScored = Number(league.settings?.last_scored_leg)
  const isCurrentSeason = league.season === (nflState.league_season || nflState.season)
  const fallbackWeek = isCurrentSeason ? Math.max(1, (nflState.week || 1) - 1) : 17
  const lastScoredWeek =
    Number.isFinite(rawLastScored) && rawLastScored > 0
      ? Math.min(18, rawLastScored)
      : league.status === 'complete'
        ? 17
        : fallbackWeek

  const currentNflWeek = Math.min(18, Math.max(1, Number(nflState.week) || 1))
  const maxPlayoffRound = Array.isArray(bracket)
    ? bracket.reduce((mx, b) => Math.max(mx, Number(b?.r) || 0), 0)
    : 0
  const roundType = Number(league.settings?.playoff_round_type) || 0
  const totalPlayoffWeeks =
    maxPlayoffRound > 0
      ? roundType === 2
        ? maxPlayoffRound * 2
        : roundType === 1
          ? maxPlayoffRound + 1
          : maxPlayoffRound
      : 3
  const maxSeasonWeek = Math.min(18, playoffWeekStart + totalPlayoffWeeks - 1)
  const liveWeek =
    isCurrentSeason &&
    league.status === 'in_season' &&
    currentNflWeek > lastScoredWeek &&
    currentNflWeek <= maxSeasonWeek
      ? currentNflWeek
      : null

  const maxWeekToFetch =
    league.status === 'complete'
      ? Math.max(17, maxSeasonWeek)
      : Math.min(18, Math.max(lastScoredWeek, liveWeek ?? 0, 1))

  const weekNums = Array.from({ length: maxWeekToFetch }, (_, i) => i + 1)
  const weekResults = await Promise.all(
    weekNums.map(async (week) => {
      const matchups = await getJson<SleeperMatchup[]>(
        `${SLEEPER_API}/league/${league.league_id}/matchups/${week}`,
        signal,
      ).catch(catchNonAbort<SleeperMatchup[]>([]))
      return { week, matchups: Array.isArray(matchups) ? matchups : [] }
    }),
  )

  const weeks: Record<number, SleeperMatchup[]> = {}
  for (const r of weekResults) {
    weeks[r.week] = r.matchups
  }

  // Enrich live in-progress week with projected final points (actual + remaining starter proj weighted by ESPN clock)
  if (liveWeek != null && weeks[liveWeek]?.length) {
    try {
      const season = league.season
      const scoring = league.scoring_settings || {}
      const [projItems, weekStats, scoreboard] = await Promise.all([
        getJson<SleeperProjectionItem[]>(
          `https://api.sleeper.com/projections/nfl/${season}/${liveWeek}?season_type=regular`,
          signal,
        ).catch(catchNonAbort<SleeperProjectionItem[]>([])),
        getJson<Record<string, Record<string, number>>>(
          `${SLEEPER_API}/stats/nfl/regular/${season}/${liveWeek}?season_type=regular`,
          signal,
        ).catch(catchNonAbort<Record<string, Record<string, number>>>({})),
        getJson<EspnScoreboard>(
          `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${liveWeek}&year=${season}`,
          signal,
        ).catch(catchNonAbort<EspnScoreboard | null>(null)),
      ])

      const teamProgress = new Map<string, { state: 'pre' | 'in' | 'post'; progress: number }>()
      for (const ev of scoreboard?.events || []) {
        const comp = ev.competitions?.[0]
        if (!comp) continue
        const state = comp.status?.type?.state || 'pre'
        const period = Number(comp.status?.period) || 1
        const clockSecs = parseClockSeconds(comp.status?.displayClock)
        let progress = 0
        if (state === 'post') {
          progress = 1
        } else if (state === 'in') {
          const elapsedInPeriod = Math.max(0, Math.min(900, 900 - clockSecs))
          const totalElapsed = Math.min(3600, (Math.min(4, period) - 1) * 900 + elapsedInPeriod)
          progress = Math.max(0, Math.min(1, totalElapsed / 3600))
        }
        for (const c of comp.competitors || []) {
          const abbr = normalizeTeam(c.team?.abbreviation)
          if (abbr) teamProgress.set(abbr, { state, progress })
        }
      }

      const projByPlayer = new Map<string, { team?: string; projPts: number }>()
      for (const item of projItems) {
        if (!item?.player_id) continue
        projByPlayer.set(item.player_id, {
          team: item.team || undefined,
          projPts: scoreStatLine(item.stats, scoring),
        })
      }

      for (const m of weeks[liveWeek]) {
        const actualTotal =
          typeof m.custom_points === 'number' && Number.isFinite(m.custom_points)
            ? m.custom_points
            : Number(m.points) || 0
        const starters = m.starters || []
        let remainingProj = 0

        for (let idx = 0; idx < starters.length; idx++) {
          const pid = starters[idx]
          if (!pid || pid === '0') continue
          const projInfo = projByPlayer.get(pid)
          const pregameProj = projInfo?.projPts ?? 0
          if (pregameProj <= 0) continue

          const st = weekStats[pid]
          const hasPlayed =
            st != null &&
            ((st.gp ?? 0) > 0 ||
              (st.gms_active ?? 0) > 0 ||
              (st.tm_off_snp ?? 0) > 0 ||
              (st.tm_def_snp ?? 0) > 0 ||
              (st.tm_st_snp ?? 0) > 0)
          const starterActual = m.players_points?.[pid] ?? m.starters_points?.[idx] ?? 0
          const gameInfo = projInfo?.team ? teamProgress.get(projInfo.team) : undefined

          if (gameInfo?.state === 'post') {
            continue
          } else if (gameInfo?.state === 'in') {
            remainingProj += pregameProj * (1 - gameInfo.progress)
          } else if (gameInfo?.state === 'pre') {
            remainingProj += pregameProj
          } else if (!hasPlayed && starterActual === 0) {
            remainingProj += pregameProj
          }
        }

        m.projected_points = Math.round((actualTotal + remainingProj) * 100) / 100
      }
    } catch (err) {
      if (signal?.aborted) throw err
    }
  }

  const payload: RawSeasonPayload = {
    league,
    rosters: Array.isArray(rosters) ? rosters : [],
    users: Array.isArray(users) ? users : [],
    bracket: Array.isArray(bracket) ? bracket : [],
    weeks,
    playoffWeekStart,
    regularSeasonWeeks,
    lastScoredWeek,
    liveWeek: liveWeek != null && weeks[liveWeek]?.length ? liveWeek : null,
    hasMedian,
  }
  if (league.status === 'complete') {
    writeCachedCompletedSeason(payload)
  }
  return payload
}

export async function loadLeagueHistory(
  leagueId: string,
  onProgress?: (msg: string) => void,
  signal?: AbortSignal,
): Promise<LeagueHistoryData> {
  const cleanId = leagueId.trim()
  if (!cleanId) throw new Error('Please enter a Sleeper League ID or @username.')

  onProgress?.('Connecting to Sleeper…')
  const [firstLeague, nflState] = await Promise.all([
    getJson<SleeperLeague>(
      `${SLEEPER_API}/league/${cleanId}`,
      signal,
      'Sleeper league not found. Please verify the League ID.',
    ),
    getJson<NflState>(`${SLEEPER_API}/state/nfl`, signal),
  ])

  if (!firstLeague?.league_id) {
    throw new Error('Invalid league payload returned from Sleeper.')
  }

  // Walk previous_league_id chain (max 15 seasons)
  const chain: SleeperLeague[] = []
  const visited = new Set<string>()
  let cursor: SleeperLeague | null = firstLeague

  while (cursor && cursor.league_id && !visited.has(cursor.league_id) && chain.length < 15) {
    visited.add(cursor.league_id)
    if (cursor.status === 'complete') {
      writeCachedLeagueMeta(cursor)
    }
    if (cursor.status === 'in_season' || cursor.status === 'complete') {
      chain.push(cursor)
    }
    const prevId: string | null | undefined = cursor.previous_league_id
    if (!prevId || prevId === '0' || visited.has(prevId)) break
    const cachedPrev = readCachedLeagueMeta(prevId)
    if (cachedPrev) {
      cursor = cachedPrev
      continue
    }
    onProgress?.(`Discovering ${Number(cursor.season) - 1} season…`)
    try {
      cursor = await getJson<SleeperLeague>(`${SLEEPER_API}/league/${prevId}`, signal)
    } catch (err) {
      if (signal?.aborted) throw err
      break
    }
  }

  if (chain.length === 0) {
    throw new Error(`"${firstLeague.name}" has no active or completed seasons yet.`)
  }

  // Fetch season data in small batches of 3 for fast parallel load
  const seasons: RawSeasonPayload[] = []
  const batchSize = 3
  for (let i = 0; i < chain.length; i += batchSize) {
    const batch = chain.slice(i, i + batchSize)
    const years = batch.map((l) => l.season).join(', ')
    onProgress?.(`Loading ${years} (${Math.min(i + batch.length, chain.length)}/${chain.length} seasons)…`)
    const loaded = await Promise.all(batch.map((lg) => fetchSingleSeason(lg, nflState, signal)))
    seasons.push(...loaded)
  }

  const liveSeason = seasons.find((s) => s.liveWeek != null)
  return {
    latestLeagueId: chain[0].league_id,
    leagueName: chain[0].name,
    seasons,
    liveWeekInfo: liveSeason ? { season: liveSeason.league.season, week: liveSeason.liveWeek! } : null,
    lastUpdated: Date.now(),
  }
}
