import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  CircleAlert,
  Clock3,
  Crown,
  History,
  RefreshCw,
  Share2,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import { analyzeLeagueHistory, type LeagueHistoryAnalysis } from './historyEngine'
import { computeRivalries } from './rivalriesEngine'
import {
  fetchUserLeagues,
  loadLeagueHistory,
  type LeagueHistoryData,
  type UserLeagueOption,
} from './sleeperHistory'
import {
  GreatestTeamsView,
  type FormulaPreset,
  type TeamFilter,
} from './components/GreatestTeamsView'
import { ChampionsTimelineView } from './components/ChampionsTimelineView'
import { CareerLeaderboardView } from './components/CareerLeaderboardView'
import { RivalriesView } from './components/RivalriesView'
import { LeagueRecordsView } from './components/LeagueRecordsView'
import { MethodologySection } from './components/MethodologySection'
import './App.css'

type View = 'teams' | 'owners' | 'history'
type OwnersSubView = 'leaderboard' | 'rivalries'

interface RecentLeague {
  id: string
  name: string
  span: string
}

const RECENT_KEY = 'fantasy-history-recent-v1'
const MAX_RECENT = 5

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  )
}

function readRecent(): RecentLeague[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (x): x is RecentLeague =>
          Boolean(x) &&
          typeof x === 'object' &&
          typeof (x as RecentLeague).id === 'string' &&
          typeof (x as RecentLeague).name === 'string',
      )
      .slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

const VALID_PRESETS: FormulaPreset[] = ['balanced', 'regSeason', 'playoffMonster', 'juggernaut']
const VALID_FILTERS: TeamFilter[] = ['all', 'champions', 'non-champions', 'worst']

function getInitialQuery(): {
  league: string
  view: View
  ownersSub: OwnersSubView
  owner: string
  preset: FormulaPreset
  filter: TeamFilter
  compare: string[]
} {
  if (typeof window === 'undefined') {
    return {
      league: '',
      view: 'teams',
      ownersSub: 'leaderboard',
      owner: '',
      preset: 'balanced',
      filter: 'all',
      compare: [],
    }
  }
  const params = new URLSearchParams(window.location.search)
  const league = (params.get('league') || params.get('user') || '').trim()
  const rawView = (params.get('view') || '').trim()
  const owner = (params.get('owner') || '').trim()
  const rawPreset = (params.get('preset') || '').trim() as FormulaPreset
  const rawFilter = (params.get('filter') || '').trim() as TeamFilter
  const preset = VALID_PRESETS.includes(rawPreset) ? rawPreset : 'balanced'
  const filter = VALID_FILTERS.includes(rawFilter) ? rawFilter : 'all'
  const compare = (params.get('compare') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)

  if (rawView === 'owners' || rawView === 'careers') {
    return { league, view: 'owners', ownersSub: 'leaderboard', owner, preset, filter, compare }
  }
  if (rawView === 'rivalries') {
    return { league, view: 'owners', ownersSub: 'rivalries', owner, preset, filter, compare }
  }
  if (rawView === 'history' || rawView === 'champions' || rawView === 'records') {
    return { league, view: 'history', ownersSub: 'leaderboard', owner, preset, filter, compare }
  }
  return { league, view: 'teams', ownersSub: 'leaderboard', owner, preset, filter, compare }
}

export default function App() {
  const initial = useMemo(getInitialQuery, [])
  const [query, setQuery] = useState(initial.league)
  const [view, setView] = useState<View>(initial.view)
  const [ownersSub, setOwnersSub] = useState<OwnersSubView>(initial.ownersSub)
  const [rivalryFocusOwner, setRivalryFocusOwner] = useState<string>(initial.owner)
  const [teamPreset, setTeamPreset] = useState<FormulaPreset>(initial.preset)
  const [teamFilter, setTeamFilter] = useState<TeamFilter>(initial.filter)
  const [compareKeys, setCompareKeys] = useState<string[]>(initial.compare)
  const [rawHistory, setRawHistory] = useState<LeagueHistoryData | null>(null)
  const [busy, setBusy] = useState(Boolean(initial.league))
  const [progressMsg, setProgressMsg] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [userLeagues, setUserLeagues] = useState<UserLeagueOption[]>([])
  const [resolvedUser, setResolvedUser] = useState('')
  const [recentLeagues, setRecentLeagues] = useState<RecentLeague[]>(readRecent)
  const [includeLiveWeek, setIncludeLiveWeek] = useState(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('live') === '1'
  })
  const abortRef = useRef<AbortController | null>(null)

  const analysis: LeagueHistoryAnalysis | null = useMemo(() => {
    if (!rawHistory) return null
    return analyzeLeagueHistory(rawHistory, includeLiveWeek)
  }, [rawHistory, includeLiveWeek])

  const rivalries = useMemo(() => {
    if (!rawHistory) return []
    return computeRivalries(rawHistory, includeLiveWeek)
  }, [rawHistory, includeLiveWeek])

  const changeView = (next: View) => {
    setView(next)
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const activeLeague = rawHistory?.latestLeagueId
    if (activeLeague) {
      url.searchParams.set('league', activeLeague)
      url.searchParams.delete('user')
    }
    const urlView = view === 'owners' && ownersSub === 'rivalries' ? 'rivalries' : view
    if (urlView === 'teams') url.searchParams.delete('view')
    else url.searchParams.set('view', urlView)

    if (view === 'teams' && teamFilter !== 'all') url.searchParams.set('filter', teamFilter)
    else url.searchParams.delete('filter')

    if (view === 'teams' && teamFilter !== 'worst' && teamPreset !== 'balanced') {
      url.searchParams.set('preset', teamPreset)
    } else {
      url.searchParams.delete('preset')
    }

    if (view === 'owners' && ownersSub === 'rivalries' && rivalryFocusOwner) {
      url.searchParams.set('owner', rivalryFocusOwner)
    } else {
      url.searchParams.delete('owner')
    }

    if (view === 'teams' && compareKeys.length > 0) {
      url.searchParams.set('compare', compareKeys.join(','))
    } else {
      url.searchParams.delete('compare')
    }

    if (includeLiveWeek) url.searchParams.set('live', '1')
    else url.searchParams.delete('live')

    window.history.replaceState({}, '', url.toString())
  }, [
    rawHistory?.latestLeagueId,
    view,
    ownersSub,
    rivalryFocusOwner,
    teamPreset,
    teamFilter,
    compareKeys,
    includeLiveWeek,
  ])

  const recordRecent = useCallback((loaded: LeagueHistoryData) => {
    const yrs = loaded.seasons.map((s) => Number(s.league.season)).sort((a, b) => a - b)
    const span = yrs.length > 1 ? `${yrs[0]}–${yrs[yrs.length - 1]}` : String(yrs[0] ?? '')
    const entry: RecentLeague = {
      id: loaded.latestLeagueId,
      name: loaded.leagueName || `League ${loaded.latestLeagueId}`,
      span,
    }
    setRecentLeagues((prev) => {
      const merged = [entry, ...prev.filter((r) => r.id !== entry.id)].slice(0, MAX_RECENT)
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(merged))
      } catch {
        // Ignore storage errors
      }
      return merged
    })
  }, [])

  const loadByLeagueId = useCallback(
    async (rawId: string, clearUserPicker = false) => {
      const activeId = rawId.trim()
      if (!activeId) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      if (clearUserPicker) {
        setUserLeagues([])
        setResolvedUser('')
      }
      setQuery(activeId)
      setBusy(true)
      setError('')
      setProgressMsg('Loading league history…')

      try {
        const loaded = await loadLeagueHistory(activeId, setProgressMsg, controller.signal)
        if (controller.signal.aborted) return
        setRawHistory(loaded)
        recordRecent(loaded)
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href)
          url.searchParams.set('league', loaded.latestLeagueId)
          url.searchParams.delete('user')
          window.history.replaceState({}, '', url.toString())
        }
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return
        setError(err instanceof Error ? err.message : 'Could not load Sleeper league history.')
      } finally {
        if (abortRef.current === controller) {
          setBusy(false)
          setProgressMsg('')
        }
      }
    },
    [recordRecent],
  )

  const handleLookup = useCallback(
    async (overrideInput?: string) => {
      const raw = (overrideInput ?? query).trim()
      if (!raw) {
        setError('Enter a Sleeper @username or League ID.')
        setBusy(false)
        return
      }
      if (/^\d+$/.test(raw)) {
        await loadByLeagueId(raw, true)
        return
      }

      const username = raw.replace(/^@+/, '').trim()
      if (!username) {
        setError('Enter a Sleeper @username or League ID.')
        setBusy(false)
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setBusy(true)
      setError('')
      setProgressMsg(`Finding leagues for @${username}…`)

      try {
        const leagues = await fetchUserLeagues(username, controller.signal)
        if (controller.signal.aborted) return
        if (leagues.length === 0) {
          setUserLeagues([])
          setResolvedUser('')
          setError(`No active or completed Sleeper leagues found for "@${username}".`)
          return
        }
        setUserLeagues(leagues)
        setResolvedUser(username)
        await loadByLeagueId(leagues[0].league_id, false)
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return
        setUserLeagues([])
        setResolvedUser('')
        setError(err instanceof Error ? err.message : 'Could not find Sleeper user.')
      } finally {
        if (abortRef.current === controller) {
          setBusy(false)
          setProgressMsg('')
        }
      }
    },
    [query, loadByLeagueId],
  )

  useEffect(() => {
    if (initial.league) {
      void handleLookup(initial.league)
    }
    return () => {
      abortRef.current?.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleShare() {
    if (typeof window === 'undefined') return
    const activeId = rawHistory?.latestLeagueId ?? (/^\d+$/.test(query.trim()) ? query.trim() : '')
    if (!activeId) return
    const url = new URL(window.location.href)
    url.searchParams.set('league', activeId)
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy shareable link:', url.toString())
    }
  }

  const topOwner = analysis?.careers[0] ?? null
  const goat = analysis?.records.greatestOverall ?? null
  const topReg = analysis?.records.greatestRegSeason ?? null

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark">
            <History size={16} strokeWidth={2.4} />
          </span>
          <span>
            FANTASY<span className="brand-light">HISTORY</span>
          </span>
        </a>
        <div className="topbar-right">
          <span className="season-label">
            {analysis ? `${analysis.seasonSpan} · ${analysis.seasonsCount} SEASONS` : 'SLEEPER ARCHIVE'}
          </span>
          <span className="live-dot" />
          <span className="live-label">LIVE DATA</span>
        </div>
      </header>

      <section className="intro" id="top">
        <div>
          <p className="eyebrow">
            ALL-TIME LEAGUE ARCHIVE <span>·</span>{' '}
            {analysis ? analysis.leagueName.toUpperCase() : 'SLEEPER FANTASY'}
          </p>
          <h1>
            League history, <em>ranked.</em>
          </h1>
          <p className="intro-copy">
            Walk every linked season of your Sleeper league to crown the greatest teams ever, compare regular-season dominance across eras, and track all-time owner careers.
          </p>
        </div>

        <div className="league-control">
          <label htmlFor="league-input">SLEEPER @USERNAME OR LEAGUE ID</label>
          <div className="league-input-row">
            <input
              id="league-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleLookup()
              }}
              placeholder="@username or League ID"
              aria-label="Sleeper username or League ID"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
            <button
              type="button"
              className={`share-button ${copied ? 'copied' : ''}`}
              onClick={() => void handleShare()}
              disabled={busy || !rawHistory}
              title="Copy shareable league link"
            >
              {copied ? <Check size={13} /> : <Share2 size={13} />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              className="refresh-button"
              onClick={() => void handleLookup()}
              disabled={busy || !query.trim()}
            >
              <RefreshCw size={13} className={busy ? 'spin' : ''} />
              <span>{busy ? 'Loading…' : 'Refresh'}</span>
            </button>
          </div>

          <div className="refresh-meta">
            <Clock3 size={11} />
            <span>
              {busy && progressMsg
                ? progressMsg.toUpperCase()
                : rawHistory
                  ? `LOADED ${rawHistory.seasons.length} SEASONS · UPDATED ${new Date(rawHistory.lastUpdated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : 'ENTER A SLEEPER @USERNAME TO PICK A LEAGUE'}
            </span>
          </div>

          {userLeagues.length > 0 && (
            <div className="quick-leagues-row" aria-label={`Leagues for @${resolvedUser}`}>
              <span className="quick-leagues-label">@{resolvedUser}</span>
              {userLeagues.map((lg) => (
                <button
                  key={lg.league_id}
                  type="button"
                  className={`quick-league-chip ${rawHistory?.latestLeagueId === lg.league_id ? 'active' : ''}`}
                  onClick={() => void loadByLeagueId(lg.league_id, false)}
                  disabled={busy}
                  title={`${lg.name} (${lg.season} · ${lg.total_rosters}T)`}
                >
                  <span>{lg.name}</span>
                  {lg.isDynasty && <span className="dynasty-badge">DYN</span>}
                </button>
              ))}
            </div>
          )}

          {userLeagues.length === 0 && recentLeagues.length > 0 && (
            <div className="quick-leagues-row" aria-label="Recent leagues">
              <span className="quick-leagues-label">RECENT</span>
              {recentLeagues.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`quick-league-chip ${rawHistory?.latestLeagueId === r.id ? 'active' : ''}`}
                  onClick={() => void loadByLeagueId(r.id, true)}
                  disabled={busy}
                  title={`${r.name} (${r.span})`}
                >
                  <span>{r.name}</span>
                  {r.span && <span className="dynasty-badge">{r.span}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          <CircleAlert size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* Summary KPI Strip */}
      <section className="summary-strip" aria-label="All-Time Overview">
        <div className="summary-item">
          <span className="summary-label">LEAGUE ARCHIVE</span>
          <strong>{analysis ? analysis.leagueName : busy ? 'Scanning history…' : 'No league loaded'}</strong>
          <span className="summary-note">
            {analysis
              ? `${analysis.seasonSpan} · ${analysis.seasonsCount} seasons · ${analysis.totalTeamSeasons} team-seasons`
              : 'Enter a Sleeper @username or League ID above'}
          </span>
        </div>

        <div className="summary-item">
          <span className="summary-label">
            <Crown size={11} className="gold-icon" /> ALL-TIME GREATEST TEAM
          </span>
          <strong>
            {goat ? (
              <span className="kpi-inline">
                {goat.season} {goat.teamName}
                <span className="kpi-badge gold">{goat.overallDominanceScore.toFixed(1)}</span>
              </span>
            ) : (
              '--'
            )}
          </strong>
          <span className="summary-note">
            {goat
              ? `${goat.ownerName} · ${(goat.expectedWinPct * 100).toFixed(1)}% xW · +${goat.pfGapVsNext.toFixed(0)} pts vs #2`
              : 'Highest Overall Dominance score'}
          </span>
        </div>

        <div className="summary-item">
          <span className="summary-label">BEST REGULAR SEASON</span>
          <strong>
            {topReg ? (
              <span className="kpi-inline">
                {topReg.season} {topReg.teamName}
                <span className="kpi-badge accent">{topReg.regDominanceScore.toFixed(1)}</span>
              </span>
            ) : (
              '--'
            )}
          </strong>
          <span className="summary-note">
            {topReg
              ? `${topReg.ownerName} · ${topReg.actualWins}–${topReg.actualLosses} · +${topReg.pctOverRest.toFixed(1)}% vs rest of league`
              : 'Top 14-week regular season score'}
          </span>
        </div>

        <div className="summary-item">
          <span className="summary-label">TOP CAREER OWNER</span>
          <strong>
            {topOwner ? (
              <span className="kpi-inline">
                {topOwner.ownerName}
                <span className="kpi-badge pos">{topOwner.championships}× Title</span>
              </span>
            ) : (
              '--'
            )}
          </strong>
          <span className="summary-note">
            {topOwner
              ? `${topOwner.totalWins}–${topOwner.totalLosses} (${(topOwner.expectedWinPct * 100).toFixed(1)}% xW) · ${topOwner.finalsAppearances} Finals`
              : 'Most championships & career win rate'}
          </span>
        </div>
      </section>

      {/* Main Board */}
      <section className="main-board">
        <div className="board-header">
          <div>
            <div className="eyebrow-row">
              <p className="eyebrow">
                {view === 'teams' && 'ALL-TIME TEAM RANKINGS'}
                {view === 'owners' && (ownersSub === 'rivalries' ? 'HEAD-TO-HEAD RIVALRIES' : 'FRANCHISE OWNER CAREERS')}
                {view === 'history' && 'CHAMPIONS & RECORD BOOK'}
                <span>·</span> {analysis ? `${analysis.seasonSpan}` : 'FANTASY HISTORY'}
              </p>
              {rawHistory?.liveWeekInfo && (
                <button
                  type="button"
                  className={`live-week-toggle ${includeLiveWeek ? 'active' : ''}`}
                  onClick={() => setIncludeLiveWeek((prev) => !prev)}
                  aria-pressed={includeLiveWeek}
                  title={`Toggle ${rawHistory.liveWeekInfo.season} Week ${rawHistory.liveWeekInfo.week} live projected points`}
                >
                  <span className="live-toggle-dot" />
                  <span>
                    {includeLiveWeek ? 'Including Current Week' : 'Include Current Week'}
                  </span>
                </button>
              )}
            </div>
            <h2>
              {view === 'teams' && 'Greatest Teams in League History'}
              {view === 'owners' && (ownersSub === 'rivalries' ? 'Head-to-Head Rivalries' : 'All-Time Owners')}
              {view === 'history' && 'Champions & All-Time Records'}
            </h2>
          </div>

          <div className="view-tabs" role="tablist">
            <button
              type="button"
              className={view === 'teams' ? 'selected' : ''}
              onClick={() => changeView('teams')}
            >
              <Trophy size={12} />
              <span>Teams</span>
            </button>
            <button
              type="button"
              className={view === 'owners' ? 'selected' : ''}
              onClick={() => changeView('owners')}
            >
              <Users size={12} />
              <span>Owners</span>
            </button>
            <button
              type="button"
              className={view === 'history' ? 'selected' : ''}
              onClick={() => changeView('history')}
            >
              <Crown size={12} />
              <span>History</span>
            </button>
          </div>
        </div>

        {!analysis ? (
          <div className="empty-state">
            {busy ? (
              <p>
                <RefreshCw size={16} className="spin" /> {progressMsg || 'Loading full Sleeper league history…'}
              </p>
            ) : (
              <p>
                Enter your Sleeper <strong>@username</strong> or <strong>League ID</strong> above to walk every season of your league and rank the greatest teams of all time.
              </p>
            )}
          </div>
        ) : (
          <>
            {view === 'teams' && (
              <GreatestTeamsView
                analysis={analysis}
                preset={teamPreset}
                onPresetChange={setTeamPreset}
                filter={teamFilter}
                onFilterChange={setTeamFilter}
                compareKeys={compareKeys}
                onCompareChange={setCompareKeys}
              />
            )}
            {view === 'owners' && (
              <div className="panel-stack">
                <div className="subtoolbar">
                  <div className="pill-group" role="group" aria-label="Owner view">
                    <button
                      type="button"
                      className={ownersSub === 'leaderboard' ? 'active' : ''}
                      onClick={() => setOwnersSub('leaderboard')}
                    >
                      <Users size={11} /> Leaderboard
                    </button>
                    <button
                      type="button"
                      className={ownersSub === 'rivalries' ? 'active' : ''}
                      onClick={() => setOwnersSub('rivalries')}
                    >
                      <Swords size={11} /> H2H Rivalries
                    </button>
                  </div>
                  {ownersSub === 'leaderboard' && (
                    <span className="subtoolbar-hint">
                      Click any owner to expand season-by-season career &amp; H2H rivalries
                    </span>
                  )}
                </div>

                {ownersSub === 'leaderboard' ? (
                  <CareerLeaderboardView
                    analysis={analysis}
                    onInspectRivalries={(ownerKey) => {
                      setRivalryFocusOwner(ownerKey)
                      setOwnersSub('rivalries')
                    }}
                  />
                ) : (
                  <RivalriesView
                    key={rivalryFocusOwner || 'default'}
                    profiles={rivalries}
                    initialOwnerKey={rivalryFocusOwner}
                    onOwnerChange={setRivalryFocusOwner}
                  />
                )}
              </div>
            )}
            {view === 'history' && (
              <div className="history-combined">
                <ChampionsTimelineView analysis={analysis} />
                <div className="history-section-divider">
                  <p className="eyebrow">HALL OF FAME &amp; INFAMY</p>
                  <h3>All-Time League Records</h3>
                </div>
                <LeagueRecordsView analysis={analysis} />
              </div>
            )}

            <div className="board-footer">
              <div className="footer-legend">
                <span className="legend-item">
                  <i className="dot gold" /> CHAMPION
                </span>
                <span className="legend-item">
                  <i className="dot pos" /> IN SEASON
                </span>
                <span className="legend-item">
                  <i className="dot accent" /> H2H + MEDIAN xW%
                </span>
              </div>
              <div className="footer-meta">
                {analysis.seasonsCount} SEASONS · {analysis.totalTeamSeasons} TEAM-SEASONS · SLEEPER API
              </div>
            </div>
          </>
        )}
      </section>

      <MethodologySection />
    </div>
  )
}
