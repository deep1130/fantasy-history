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
  custom_points?: number | null
}

export interface BracketMatchup {
  r: number
  m: number
  t1: number | null
  t2: number | null
  w: number | null
  l: number | null
  p?: number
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
  hasMedian: boolean
}

export interface LeagueHistoryData {
  latestLeagueId: string
  leagueName: string
  seasons: RawSeasonPayload[] // newest first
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

  const maxWeekToFetch =
    league.status === 'complete' ? 17 : Math.min(17, Math.max(lastScoredWeek, 1))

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

  return {
    league,
    rosters: Array.isArray(rosters) ? rosters : [],
    users: Array.isArray(users) ? users : [],
    bracket: Array.isArray(bracket) ? bracket : [],
    weeks,
    playoffWeekStart,
    regularSeasonWeeks,
    lastScoredWeek,
    hasMedian,
  }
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
    if (cursor.status === 'in_season' || cursor.status === 'complete') {
      chain.push(cursor)
    }
    const prevId: string | null | undefined = cursor.previous_league_id
    if (!prevId || prevId === '0' || visited.has(prevId)) break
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

  return {
    latestLeagueId: chain[0].league_id,
    leagueName: chain[0].name,
    seasons,
    lastUpdated: Date.now(),
  }
}
