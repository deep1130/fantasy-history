import { Fragment, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowUpDown, ChevronDown, ChevronRight, Crown, Flame, Scale, Search, Skull } from 'lucide-react'
import type { LeagueHistoryAnalysis, SeasonTeamRecord } from '../historyEngine'
import { TeamDetailDrawer } from './TeamDetailDrawer'
import { TeamComparePanel } from './TeamComparePanel'

export type FormulaPreset = 'balanced' | 'regSeason' | 'playoffMonster' | 'juggernaut'
export type TeamFilter = 'all' | 'champions' | 'non-champions' | 'worst'
type SortKey = 'score' | 'xw' | 'pfGap' | 'vsRest'

interface Props {
  analysis: LeagueHistoryAnalysis
  preset: FormulaPreset
  onPresetChange: (next: FormulaPreset) => void
  filter: TeamFilter
  onFilterChange: (next: TeamFilter) => void
  compareKeys: string[]
  onCompareChange: Dispatch<SetStateAction<string[]>>
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

function finishBadge(t: SeasonTeamRecord) {
  if (t.isPendingPlayoffs) return <span className="pill pending">IN SEASON</span>
  if (t.isChampion) return <span className="pill champ"><Crown size={10} /> CHAMP</span>
  if (t.playoffFinish === 2) return <span className="pill silver">#2 FINAL</span>
  if (t.playoffFinish === 3) return <span className="pill bronze">#3</span>
  if (t.playoffFinish != null) return <span className="pill neutral">#{t.playoffFinish} PO</span>
  return <span className="pill muted">MISSED</span>
}

function getPresetScore(t: SeasonTeamRecord, preset: FormulaPreset, isWorst: boolean): number {
  if (isWorst) return t.worstTeamScore
  switch (preset) {
    case 'regSeason':
      return t.regDominanceScore
    case 'playoffMonster':
      return t.playoffMonsterScore
    case 'juggernaut':
      return t.juggernautScore
    case 'balanced':
    default:
      return t.overallDominanceScore
  }
}

function presetLabel(preset: FormulaPreset, isWorst: boolean): string {
  if (isWorst) return 'FLOOR RATING'
  switch (preset) {
    case 'regSeason':
      return 'REG RATING'
    case 'playoffMonster':
      return 'PO MONSTER'
    case 'juggernaut':
      return 'SCORING'
    case 'balanced':
    default:
      return 'OVERALL'
  }
}

export function GreatestTeamsView({
  analysis,
  preset,
  onPresetChange,
  filter,
  onFilterChange,
  compareKeys,
  onCompareChange,
}: Props) {
  const [sortBy, setSortBy] = useState<SortKey>('score')
  const [seasonFilter, setSeasonFilter] = useState<string>('all')
  const [includeActiveSeason, setIncludeActiveSeason] = useState(false)
  const [search, setSearch] = useState('')
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const isWorst = filter === 'worst'
  const activeSeasonName = useMemo(
    () => analysis.seasons.find((s) => s.teams.some((t) => t.isPendingPlayoffs))?.season ?? null,
    [analysis.seasons],
  )
  const hasCompletedSeasons = useMemo(
    () => analysis.allTeams.some((t) => !t.isPendingPlayoffs),
    [analysis.allTeams],
  )
  const isPlayoffPreset = preset === 'balanced' || preset === 'playoffMonster'
  const showActiveToggle =
    activeSeasonName != null &&
    hasCompletedSeasons &&
    seasonFilter === 'all' &&
    filter === 'all' &&
    isPlayoffPreset

  const teamByKey = useMemo(
    () => new Map(analysis.allTeams.map((t) => [`${t.season}-${t.rosterId}`, t])),
    [analysis.allTeams],
  )
  const compareTeamA = compareKeys[0] ? (teamByKey.get(compareKeys[0]) ?? null) : null
  const compareTeamB = compareKeys[1] ? (teamByKey.get(compareKeys[1]) ?? null) : null

  const toggleCompare = (key: string) => {
    onCompareChange((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key)
      if (prev.length < 2) return [...prev, key]
      return [prev[0], key]
    })
  }

  const rows = useMemo(() => {
    let list = [...analysis.allTeams]
    if (filter === 'champions') list = list.filter((t) => t.isChampion)
    if (filter === 'non-champions') list = list.filter((t) => !t.isChampion && !t.isPendingPlayoffs)
    if (seasonFilter !== 'all') list = list.filter((t) => t.season === seasonFilter)
    if (showActiveToggle && !includeActiveSeason) {
      list = list.filter((t) => !t.isPendingPlayoffs)
    }
    if (filter === 'worst') {
      const nonPo = list.filter((t) => t.playoffFinish == null)
      const completedNonPo = nonPo.filter((t) => !t.isPendingPlayoffs)
      list = completedNonPo.length > 0 ? completedNonPo : nonPo
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (t) =>
          t.teamName.toLowerCase().includes(q) ||
          t.ownerName.toLowerCase().includes(q) ||
          t.season.includes(q),
      )
    }

    list.sort((a, b) => {
      if (isWorst) {
        if (sortBy === 'xw') return a.expectedWinPct - b.expectedWinPct
        if (sortBy === 'pfGap') return b.bottom3Weeks - a.bottom3Weeks || a.lowestWeek - b.lowestWeek
        if (sortBy === 'vsRest') return a.pctOverRest - b.pctOverRest
        return a.worstTeamScore - b.worstTeamScore || a.expectedWinPct - b.expectedWinPct
      }
      if (sortBy === 'xw') return b.expectedWinPct - a.expectedWinPct || b.pointsFor - a.pointsFor
      if (sortBy === 'pfGap') return b.ppgGapVsNext - a.ppgGapVsNext || b.pfGapVsNext - a.pfGapVsNext
      if (sortBy === 'vsRest') return b.pctOverRest - a.pctOverRest
      return (
        getPresetScore(b, preset, false) - getPresetScore(a, preset, false) ||
        b.regDominanceScore - a.regDominanceScore
      )
    })
    return list
  }, [
    analysis.allTeams,
    preset,
    filter,
    isWorst,
    sortBy,
    seasonFilter,
    search,
    showActiveToggle,
    includeActiveSeason,
  ])

  const visibleRows =
    showAll || search.trim() || seasonFilter !== 'all' || filter === 'champions'
      ? rows
      : rows.slice(0, 20)

  const selectPreset = (next: FormulaPreset) => {
    onPresetChange(next)
    if (filter === 'worst') onFilterChange('all')
    setSortBy('score')
  }

  const selectFilter = (next: TeamFilter) => {
    onFilterChange(next)
    setSortBy('score')
  }

  const colLabel = presetLabel(preset, isWorst)

  return (
    <div className="panel-stack">
      <div className="subtoolbar">
        <div className="pill-group" role="group" aria-label="Team filter">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => selectFilter('all')}
          >
            All ({analysis.allTeams.length})
          </button>
          <button
            type="button"
            className={filter === 'champions' ? 'active' : ''}
            onClick={() => selectFilter('champions')}
          >
            Champs
          </button>
          <button
            type="button"
            className={filter === 'non-champions' ? 'active' : ''}
            onClick={() => selectFilter('non-champions')}
          >
            Non-Champs
          </button>
          <button
            type="button"
            className={`danger ${filter === 'worst' ? 'active' : ''}`}
            onClick={() => selectFilter('worst')}
          >
            <Skull size={11} /> Worst
          </button>
        </div>

        <div className="subtoolbar-right">
          {showActiveToggle && (
            <button
              type="button"
              className={`active-season-chip ${includeActiveSeason ? 'on' : ''}`}
              onClick={() => setIncludeActiveSeason((prev) => !prev)}
              title={`Toggle unfinished ${activeSeasonName} teams on playoff-weighted formulas`}
            >
              <Flame size={11} />
              <span>{includeActiveSeason ? `Showing ${activeSeasonName}` : `+ Active ${activeSeasonName}`}</span>
            </button>
          )}

          {!isWorst && (
            <select
              className="season-select preset-select"
              value={preset}
              onChange={(e) => selectPreset(e.target.value as FormulaPreset)}
              aria-label="Ranking formula preset"
            >
              <option value="balanced">Formula: Balanced</option>
              <option value="regSeason">Formula: Reg Season</option>
              <option value="playoffMonster">Formula: Playoff Monster</option>
              <option value="juggernaut">Formula: Juggernaut</option>
            </select>
          )}

          <select
            className="season-select"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            aria-label="Filter by season"
          >
            <option value="all">All Seasons ({analysis.seasonsCount})</option>
            {analysis.seasons.map((s) => (
              <option key={s.season} value={s.season}>
                {s.season} ({s.nTeams}T)
              </option>
            ))}
          </select>

          <div className="search-box">
            <Search size={13} />
            <input
              type="text"
              placeholder="Filter owner or team…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Card */}
      <TeamComparePanel
        teamA={compareTeamA}
        teamB={compareTeamB}
        allTeams={analysis.allTeams}
        onSelectA={(key) => onCompareChange(compareKeys[1] ? [key, compareKeys[1]] : [key])}
        onSelectB={(key) => onCompareChange(compareKeys[0] ? [compareKeys[0], key] : [key])}
        onSwap={() => {
          if (compareKeys.length === 2) onCompareChange([compareKeys[1], compareKeys[0]])
        }}
        onClear={() => onCompareChange([])}
      />

      {/* Mobile Sort Bar */}
      <div className="mobile-only mobile-sort-bar">
        <span className="mobile-sort-lbl">SORT BY</span>
        <select
          className="mobile-sort-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          aria-label="Sort teams"
        >
          <option value="score">{colLabel} (/100)</option>
          <option value="xw">Expected Win % (xW%)</option>
          <option value="pfGap">{isWorst ? 'Bottom-3 Weeks' : 'PF Gap vs #2 (PPG)'}</option>
          <option value="vsRest">PF % vs Rest of League</option>
        </select>
      </div>

      {/* Desktop Table */}
      <div className="table-wrap desktop-only">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>FRANCHISE &amp; SEASON</th>
              <th className="num sortable" onClick={() => setSortBy('score')}>
                {colLabel} <ArrowUpDown size={10} />
              </th>
              <th className="num">RECORD</th>
              <th className="num sortable" onClick={() => setSortBy('xw')}>
                {isWorst ? 'EXPECTED xW%' : 'xW% (GAP vs #2)'} <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('pfGap')}>
                {isWorst ? 'BOTTOM-3 WKS' : 'PF GAP vs #2'} <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('vsRest')}>
                vs REST OF LG <ArrowUpDown size={10} />
              </th>
              <th>PLAYOFFS</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((t, idx) => {
              const rowKey = `${t.season}-${t.rosterId}`
              const isOpen = expandedKey === rowKey
              const isCompared = compareKeys.includes(rowKey)
              const primaryScore = getPresetScore(t, preset, isWorst)
              const scoreClass = isWorst
                ? primaryScore <= 30 ? 'bad' : ''
                : primaryScore >= 85 ? 'elite' : primaryScore >= 72 ? 'great' : ''
              return (
                <Fragment key={rowKey}>
                  <tr
                    className={`clickable-row ${!isWorst && t.isChampion ? 'is-champ-row' : ''} ${isOpen ? 'expanded' : ''} ${isCompared ? 'is-compared-row' : ''}`}
                    onClick={() => setExpandedKey(isOpen ? null : rowKey)}
                  >
                    <td className="rank-cell">
                      <span className={`rank-num ${isWorst ? (idx < 3 ? 'neg' : '') : idx === 0 ? 'gold' : idx < 3 ? 'top' : ''}`}>
                        {idx + 1}
                      </span>
                    </td>
                    <td>
                      <div className="team-cell">
                        {isOpen ? <ChevronDown size={13} className="chev" /> : <ChevronRight size={13} className="chev" />}
                        {t.avatarUrl ? (
                          <img src={t.avatarUrl} alt="" className="avatar" />
                        ) : (
                          <div className="avatar-fallback">{t.ownerName.charAt(0).toUpperCase()}</div>
                        )}
                        <div className="team-meta">
                          <div className="team-title">
                            <span className="year-tag">{t.season}</span>
                            <strong>{t.teamName}</strong>
                            <button
                              type="button"
                              className={`row-compare-btn ${isCompared ? 'active' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleCompare(rowKey)
                              }}
                              title={isCompared ? 'Remove from comparison' : 'Compare this team'}
                              aria-label={`Compare ${t.season} ${t.teamName}`}
                            >
                              <Scale size={11} />
                            </button>
                          </div>
                          <span className="team-sub">
                            {t.ownerName} · {t.nTeams}T{t.hasMedian ? ' · Med' : ''}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="num">
                      <div className="score-stack">
                        <strong className={`score-badge ${scoreClass}`}>
                          {fmt(primaryScore, 1)}
                        </strong>
                        {!isWorst && t.isPendingPlayoffs && preset === 'balanced' && t.projectedOverallIfChamp != null ? (
                          <span className="sub-note accent">If Champ ~{fmt(t.projectedOverallIfChamp, 0)}</span>
                        ) : (
                          <span className="sub-note">
                            {isWorst
                              ? `xW ${fmt(t.expectedWinPct * 100, 1)}%`
                              : preset === 'regSeason'
                                ? `Bal ${fmt(t.overallDominanceScore, 1)}`
                                : `Reg ${fmt(t.regDominanceScore, 1)}`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="num mono">
                      <strong>
                        {t.actualWins}–{t.actualLosses}
                        {t.actualTies > 0 ? `–${t.actualTies}` : ''}
                      </strong>
                      <span className="sub-note">
                        {t.hasMedian ? `${t.h2hWins}-${t.h2hLosses} H2H · ${t.medianWins}-${t.medianLosses} M` : `${fmt(t.expectedWins, 1)} xW`}
                      </span>
                    </td>
                    <td className="num mono">
                      <strong>{fmt(t.expectedWinPct * 100, 1)}%</strong>
                      {isWorst ? (
                        <span className="sub-note">
                          #{t.xwRank} of {t.nTeams} · Luck {fmtSigned(t.luckDelta, 1)}W
                        </span>
                      ) : (
                        <span className={`sub-note ${t.xwGapVsNext > 0 ? 'pos' : ''}`}>
                          #{t.xwRank} · {fmtSigned(t.xwGapVsNext, 1)}%
                        </span>
                      )}
                    </td>
                    <td className="num mono">
                      {isWorst ? (
                        <>
                          <strong className={t.bottom3Weeks >= 8 ? 'neg' : ''}>
                            {t.bottom3Weeks}/{t.regWeeksPlayed} wks
                          </strong>
                          <span className="sub-note">
                            {t.top3Weeks} Top-3 · Low {fmt(t.lowestWeek, 0)}
                          </span>
                        </>
                      ) : (
                        <>
                          <strong className={t.pfGapVsNext > 0 ? 'pos' : ''}>
                            {fmtSigned(t.pfGapVsNext, 0)} pts
                          </strong>
                          <span className="sub-note">
                            #{t.pfRank} · {fmtSigned(t.ppgGapVsNext, 1)}/wk
                          </span>
                        </>
                      )}
                    </td>
                    <td className="num mono">
                      <strong className={t.pctOverRest > 0 ? 'pos' : 'neg'}>
                        {fmtSigned(t.pctOverRest, 1)}%
                      </strong>
                      <span className="sub-note">
                        {fmtSigned(t.pfOverRest, 0)} pts ({fmt(t.ppg, 1)}/wk)
                      </span>
                    </td>
                    <td>{finishBadge(t)}</td>
                  </tr>

                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={8}>
                        <TeamDetailDrawer
                          team={t}
                          preset={preset}
                          isWorst={isWorst}
                          isCompared={isCompared}
                          onToggleCompare={toggleCompare}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="mobile-only mobile-card-list">
        {visibleRows.map((t, idx) => {
          const rowKey = `${t.season}-${t.rosterId}`
          const isOpen = expandedKey === rowKey
          const isCompared = compareKeys.includes(rowKey)
          const primaryScore = getPresetScore(t, preset, isWorst)
          return (
            <div
              key={rowKey}
              className={`m-card ${!isWorst && t.isChampion ? 'is-champ' : ''} ${isCompared ? 'is-compared' : ''}`}
              onClick={() => setExpandedKey(isOpen ? null : rowKey)}
            >
              <div className="m-card-top">
                <div className="m-card-identity">
                  <span className={`m-card-rank ${isWorst ? (idx < 3 ? 'neg' : '') : idx === 0 ? 'gold' : idx < 3 ? 'top' : ''}`}>#{idx + 1}</span>
                  {t.avatarUrl ? (
                    <img src={t.avatarUrl} alt="" className="avatar" />
                  ) : (
                    <div className="avatar-fallback">{t.ownerName.charAt(0).toUpperCase()}</div>
                  )}
                  <div className="m-card-names">
                    <strong>{t.teamName}</strong>
                    <span>{t.ownerName}</span>
                  </div>
                </div>
                {finishBadge(t)}
              </div>

              <div className="m-card-records-strip">
                <span className="m-record-chip">
                  <span className="m-chip-lbl">Season:</span>
                  <span className="m-chip-val">{t.season}</span>
                </span>
                <span className="m-record-chip">
                  <span className="m-chip-lbl">H2H:</span>
                  <span className="m-chip-val">{t.h2hWins}-{t.h2hLosses}</span>
                </span>
                {t.hasMedian && (
                  <span className="m-record-chip">
                    <span className="m-chip-lbl">Median:</span>
                    <span className="m-chip-val">{t.medianWins}-{t.medianLosses}</span>
                  </span>
                )}
              </div>

              <div className="m-card-metrics-grid">
                <div className={`m-metric-cell highlight ${isWorst ? 'danger' : ''}`}>
                  <span className="m-metric-label">{colLabel}</span>
                  <strong className={`m-metric-val ${isWorst ? 'neg' : 'accent'}`}>{fmt(primaryScore, 1)}</strong>
                  <span className="m-metric-sub">
                    {isWorst
                      ? `xW ${fmt(t.expectedWinPct * 100, 1)}%`
                      : t.isPendingPlayoffs && t.projectedOverallIfChamp != null
                        ? `If Champ ~${fmt(t.projectedOverallIfChamp, 0)}`
                        : `Reg ${fmt(t.regDominanceScore, 1)}`}
                  </span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">EXPECTED xW%</span>
                  <strong className="m-metric-val">{fmt(t.expectedWinPct * 100, 1)}%</strong>
                  <span className={`m-metric-sub ${!isWorst && t.xwGapVsNext > 0 ? 'pos' : ''}`}>
                    {isWorst ? `#${t.xwRank} of ${t.nTeams}` : `#${t.xwRank} · ${fmtSigned(t.xwGapVsNext, 1)}%`}
                  </span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">ACTUAL W-L</span>
                  <strong className="m-metric-val">{t.actualWins}-{t.actualLosses}</strong>
                  <span className="m-metric-sub">Luck {fmtSigned(t.luckDelta, 1)}W</span>
                </div>
                {isWorst ? (
                  <div className="m-metric-cell">
                    <span className="m-metric-label">BOTTOM-3 WKS</span>
                    <strong className={`m-metric-val ${t.bottom3Weeks >= 8 ? 'neg' : ''}`}>
                      {t.bottom3Weeks}/{t.regWeeksPlayed}
                    </strong>
                    <span className="m-metric-sub">Low {fmt(t.lowestWeek, 0)} pts</span>
                  </div>
                ) : (
                  <div className="m-metric-cell">
                    <span className="m-metric-label">PF GAP vs #2</span>
                    <strong className={`m-metric-val ${t.pfGapVsNext > 0 ? 'pos' : ''}`}>
                      {fmtSigned(t.pfGapVsNext, 0)}
                    </strong>
                    <span className="m-metric-sub">{fmtSigned(t.ppgGapVsNext, 1)}/wk</span>
                  </div>
                )}
                <div className="m-metric-cell">
                  <span className="m-metric-label">vs REST OF LG</span>
                  <strong className={`m-metric-val ${t.pctOverRest > 0 ? 'pos' : 'neg'}`}>
                    {fmtSigned(t.pctOverRest, 1)}%
                  </strong>
                  <span className="m-metric-sub">{fmtSigned(t.pfOverRest, 0)} pts</span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">TOP-3 WKS</span>
                  <strong className="m-metric-val">{t.top3Weeks}/{t.regWeeksPlayed}</strong>
                  <span className="m-metric-sub">{fmt(t.ppg, 1)} PPG</span>
                </div>
              </div>

              {isOpen && (
                <div className="m-po-drawer">
                  <TeamDetailDrawer
                    team={t}
                    preset={preset}
                    isWorst={isWorst}
                    isCompared={isCompared}
                    onToggleCompare={toggleCompare}
                    compact
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>

      {rows.length > visibleRows.length && (
        <div className="show-more-wrap">
          <button type="button" className="show-more-btn" onClick={() => setShowAll(true)}>
            Show All {rows.length} Team-Seasons
          </button>
        </div>
      )}
    </div>
  )
}
