import { Fragment, useMemo, useState } from 'react'
import { ArrowUpDown, ChevronDown, ChevronRight, Crown, Flame, Search, Skull, Trophy, Zap } from 'lucide-react'
import type { LeagueHistoryAnalysis, SeasonTeamRecord } from '../historyEngine'

type FormulaPreset = 'balanced' | 'regSeason' | 'playoffMonster' | 'juggernaut'
type TeamFilter = 'all' | 'champions' | 'non-champions' | 'worst'
type SortKey = 'score' | 'xw' | 'pfGap' | 'vsRest'

interface Props {
  analysis: LeagueHistoryAnalysis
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
  if (isWorst) return 'SHAME SCORE'
  switch (preset) {
    case 'regSeason':
      return 'REG SCORE'
    case 'playoffMonster':
      return 'PO MONSTER'
    case 'juggernaut':
      return 'JUGGERNAUT'
    case 'balanced':
    default:
      return 'OVERALL'
  }
}

export function GreatestTeamsView({ analysis }: Props) {
  const [preset, setPreset] = useState<FormulaPreset>('balanced')
  const [filter, setFilter] = useState<TeamFilter>('all')
  const [sortBy, setSortBy] = useState<SortKey>('score')
  const [seasonFilter, setSeasonFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const isWorst = filter === 'worst'

  const rows = useMemo(() => {
    let list = [...analysis.allTeams]
    if (filter === 'champions') list = list.filter((t) => t.isChampion)
    if (filter === 'non-champions') list = list.filter((t) => !t.isChampion && !t.isPendingPlayoffs)
    if (seasonFilter !== 'all') list = list.filter((t) => t.season === seasonFilter)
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
        if (sortBy === 'pfGap') return a.ppgGapVsNext - b.ppgGapVsNext
        if (sortBy === 'vsRest') return a.pctOverRest - b.pctOverRest
        return b.worstTeamScore - a.worstTeamScore || a.expectedWinPct - b.expectedWinPct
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
  }, [analysis.allTeams, preset, filter, isWorst, sortBy, seasonFilter, search])

  const visibleRows =
    showAll || search.trim() || seasonFilter !== 'all' || filter === 'champions'
      ? rows
      : rows.slice(0, 20)

  const selectPreset = (next: FormulaPreset) => {
    setPreset(next)
    if (filter === 'worst') setFilter('all')
    setSortBy('score')
  }

  const colLabel = presetLabel(preset, isWorst)

  return (
    <div className="panel-stack">
      <div className="subtoolbar">
        <div className="pill-group" role="group" aria-label="Formula preset">
          <button
            type="button"
            className={!isWorst && preset === 'balanced' ? 'active' : ''}
            onClick={() => selectPreset('balanced')}
          >
            <Trophy size={11} /> Balanced
          </button>
          <button
            type="button"
            className={!isWorst && preset === 'regSeason' ? 'active' : ''}
            onClick={() => selectPreset('regSeason')}
          >
            Reg Season
          </button>
          <button
            type="button"
            className={!isWorst && preset === 'playoffMonster' ? 'active' : ''}
            onClick={() => selectPreset('playoffMonster')}
          >
            <Flame size={11} /> Playoff Monster
          </button>
          <button
            type="button"
            className={!isWorst && preset === 'juggernaut' ? 'active' : ''}
            onClick={() => selectPreset('juggernaut')}
          >
            <Zap size={11} /> Juggernaut
          </button>
        </div>

        <div className="pill-group" role="group" aria-label="Team filter">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => { setFilter('all'); setSortBy('score') }}
          >
            All ({analysis.allTeams.length})
          </button>
          <button
            type="button"
            className={filter === 'champions' ? 'active' : ''}
            onClick={() => { setFilter('champions'); setSortBy('score') }}
          >
            Champions
          </button>
          <button
            type="button"
            className={filter === 'non-champions' ? 'active' : ''}
            onClick={() => { setFilter('non-champions'); setSortBy('score') }}
          >
            Non-Champs
          </button>
          <button
            type="button"
            className={`danger ${filter === 'worst' ? 'active' : ''}`}
            onClick={() => { setFilter('worst'); setSortBy('score') }}
          >
            <Skull size={11} /> Worst Ever
          </button>
        </div>

        <div className="subtoolbar-right">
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
          <option value="pfGap">PF Gap vs #2 (PPG)</option>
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
                xW% (GAP vs #2) <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('pfGap')}>
                PF GAP vs #2 <ArrowUpDown size={10} />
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
              const primaryScore = getPresetScore(t, preset, isWorst)
              const scoreClass = isWorst
                ? primaryScore >= 60 ? 'bad' : ''
                : primaryScore >= 70 ? 'elite' : primaryScore >= 55 ? 'great' : ''
              return (
                <Fragment key={rowKey}>
                  <tr
                    className={`clickable-row ${!isWorst && t.isChampion ? 'is-champ-row' : ''} ${isOpen ? 'expanded' : ''}`}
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
                      <span className={`sub-note ${t.xwGapVsNext > 0 ? 'pos' : ''}`}>
                        #{t.xwRank} · {fmtSigned(t.xwGapVsNext, 1)}%
                      </span>
                    </td>
                    <td className="num mono">
                      <strong className={t.pfGapVsNext > 0 ? 'pos' : ''}>
                        {fmtSigned(t.pfGapVsNext, 0)} pts
                      </strong>
                      <span className="sub-note">
                        #{t.pfRank} · {fmtSigned(t.ppgGapVsNext, 1)}/wk
                      </span>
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
                        <div className="detail-grid">
                          <div>
                            <span className="detail-lbl">CONSISTENCY &amp; PROFILE</span>
                            <p>
                              <strong>{fmt(t.pointsFor, 1)} PF</strong> ({fmt(t.ppg, 2)} ± {fmt(t.scoreStdDev, 1)}/wk) ·{' '}
                              Floor/Ceiling: <strong>{fmt(t.lowestWeek, 1)}–{fmt(t.highestWeek, 1)}</strong> ·{' '}
                              Top-3 Wks: <strong>{t.top3Weeks}/{t.regWeeksPlayed}</strong> ·{' '}
                              Luck:{' '}
                              <strong className={t.luckDelta >= 0 ? 'pos' : 'neg'}>
                                {fmtSigned(t.luckDelta, 1)}W
                              </strong>
                            </p>
                          </div>
                          <div>
                            <span className="detail-lbl">PLAYOFF LOG</span>
                            {t.playoffGames.length > 0 ? (
                              <div className="po-log-chips">
                                {t.playoffGames.map((g) => (
                                  <span key={`${g.round}-${g.week}`} className={`po-game-chip ${g.won ? 'w' : 'l'}`}>
                                    W{g.week} {g.placementMatch === 1 ? 'FINAL' : `R${g.round}`}:{' '}
                                    <strong>{g.won ? 'W' : 'L'}</strong> {fmt(g.points, 1)}–{fmt(g.oppPoints, 1)} vs {g.oppTeamName} ({fmtSigned(g.margin, 1)})
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="muted-text">
                                {t.isPendingPlayoffs ? 'Playoffs have not concluded yet for this season.' : 'Did not play in winners bracket.'}
                              </p>
                            )}
                          </div>
                        </div>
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
          const primaryScore = getPresetScore(t, preset, isWorst)
          return (
            <div
              key={rowKey}
              className={`m-card ${!isWorst && t.isChampion ? 'is-champ' : ''}`}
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
                <span className="m-record-chip">
                  <span className="m-chip-lbl">±{fmt(t.scoreStdDev, 0)}/wk</span>
                </span>
              </div>

              <div className="m-card-metrics-grid">
                <div className={`m-metric-cell highlight ${isWorst ? 'danger' : ''}`}>
                  <span className="m-metric-label">{colLabel}</span>
                  <strong className={`m-metric-val ${isWorst ? 'neg' : 'accent'}`}>{fmt(primaryScore, 1)}</strong>
                  <span className="m-metric-sub">
                    {!isWorst && t.isPendingPlayoffs && t.projectedOverallIfChamp != null
                      ? `If Champ ~${fmt(t.projectedOverallIfChamp, 0)}`
                      : `Floor ${fmt(t.lowestWeek, 0)}`}
                  </span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">EXPECTED xW%</span>
                  <strong className="m-metric-val">{fmt(t.expectedWinPct * 100, 1)}%</strong>
                  <span className={`m-metric-sub ${t.xwGapVsNext > 0 ? 'pos' : ''}`}>
                    #{t.xwRank} · {fmtSigned(t.xwGapVsNext, 1)}%
                  </span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">ACTUAL W-L</span>
                  <strong className="m-metric-val">{t.actualWins}-{t.actualLosses}</strong>
                  <span className="m-metric-sub">Luck {fmtSigned(t.luckDelta, 1)}W</span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">PF GAP vs #2</span>
                  <strong className={`m-metric-val ${t.pfGapVsNext > 0 ? 'pos' : ''}`}>
                    {fmtSigned(t.pfGapVsNext, 0)}
                  </strong>
                  <span className="m-metric-sub">{fmtSigned(t.ppgGapVsNext, 1)}/wk</span>
                </div>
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

              {isOpen && t.playoffGames.length > 0 && (
                <div className="m-po-drawer">
                  <span className="detail-lbl">PLAYOFF LOG</span>
                  <div className="po-log-chips">
                    {t.playoffGames.map((g) => (
                      <span key={`${g.round}-${g.week}`} className={`po-game-chip ${g.won ? 'w' : 'l'}`}>
                        W{g.week} {g.placementMatch === 1 ? 'FINAL' : `R${g.round}`}:{' '}
                        <strong>{g.won ? 'W' : 'L'}</strong> {fmt(g.points, 1)}–{fmt(g.oppPoints, 1)} ({fmtSigned(g.margin, 1)})
                      </span>
                    ))}
                  </div>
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
