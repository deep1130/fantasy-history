import { Fragment, useMemo, useState } from 'react'
import { ArrowUpDown, ChevronDown, ChevronRight, Crown, Swords } from 'lucide-react'
import type { LeagueHistoryAnalysis, SeasonTeamRecord } from '../historyEngine'

type CareerSort = 'titles' | 'xwPct' | 'winPct' | 'ppg' | 'clutch' | 'peak' | 'luck'

interface Props {
  analysis: LeagueHistoryAnalysis
  onInspectRivalries?: (ownerKey: string) => void
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

function seasonTagFinish(t: SeasonTeamRecord): string {
  if (t.isPendingPlayoffs) return 'LIVE'
  if (t.isChampion) return 'CHAMP'
  if (t.playoffFinish != null) return `#${t.playoffFinish}`
  return 'OUT'
}

export function CareerLeaderboardView({ analysis, onInspectRivalries }: Props) {
  const [sortBy, setSortBy] = useState<CareerSort>('titles')
  const [expandedKey, setExpandedKey] = useState<string | null>(null)

  const sorted = useMemo(() => {
    const list = [...analysis.careers]
    list.sort((a, b) => {
      switch (sortBy) {
        case 'xwPct':
          return b.expectedWinPct - a.expectedWinPct || b.seasonsPlayed - a.seasonsPlayed
        case 'winPct':
          return b.winPct - a.winPct || b.totalWins - a.totalWins
        case 'ppg':
          return b.careerPpg - a.careerPpg
        case 'clutch':
          return (b.playoffClutchDelta ?? -999) - (a.playoffClutchDelta ?? -999)
        case 'peak':
          return b.bestTeam.overallDominanceScore - a.bestTeam.overallDominanceScore
        case 'luck':
          return b.totalLuckDelta - a.totalLuckDelta
        case 'titles':
        default:
          return (
            b.championships - a.championships ||
            b.finalsAppearances - a.finalsAppearances ||
            b.expectedWinPct - a.expectedWinPct
          )
      }
    })
    return list
  }, [analysis.careers, sortBy])

  return (
    <div className="panel-stack">
      <div className="table-wrap desktop-only">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>OWNER</th>
              <th className="num sortable" onClick={() => setSortBy('titles')}>
                TITLES / FINALS <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('winPct')}>
                CAREER W-L <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('xwPct')}>
                CAREER xW% <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('clutch')}>
                PLAYOFF CLUTCH <ArrowUpDown size={10} />
              </th>
              <th className="num sortable" onClick={() => setSortBy('ppg')}>
                CAREER PPG <ArrowUpDown size={10} />
              </th>
              <th className="sortable" onClick={() => setSortBy('peak')}>
                PEAK SEASON <ArrowUpDown size={10} />
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((c, idx) => {
              const isOpen = expandedKey === c.ownerKey
              return (
                <Fragment key={c.ownerKey}>
                  <tr
                    className={`clickable-row ${isOpen ? 'expanded' : ''}`}
                    onClick={() => setExpandedKey(isOpen ? null : c.ownerKey)}
                  >
                    <td className="rank-cell">
                      <span className={`rank-num ${idx === 0 ? 'gold' : idx < 3 ? 'top' : ''}`}>{idx + 1}</span>
                    </td>
                    <td>
                      <div className="team-cell">
                        {isOpen ? (
                          <ChevronDown size={13} className="chev" />
                        ) : (
                          <ChevronRight size={13} className="chev" />
                        )}
                        {c.avatarUrl ? (
                          <img src={c.avatarUrl} alt="" className="avatar" />
                        ) : (
                          <div className="avatar-fallback">{c.ownerName.charAt(0).toUpperCase()}</div>
                        )}
                        <div className="team-meta">
                          <strong>{c.ownerName}</strong>
                          <span className="team-sub">
                            {c.seasonsPlayed} {c.seasonsPlayed === 1 ? 'season' : 'seasons'}
                            {c.regSeasonTitles > 0 ? ` · ${c.regSeasonTitles}× Reg #1` : ''}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="num mono">
                      <div className="rings-cell">
                        {c.championships > 0 ? (
                          <span className="pill champ"><Crown size={10} /> {c.championships}×</span>
                        ) : (
                          <span className="muted-text">0</span>
                        )}
                        <span className="sub-note">{c.finalsAppearances} Finals · {c.top3Finishes} Top 3</span>
                      </div>
                    </td>
                    <td className="num mono">
                      <strong>
                        {c.totalWins}–{c.totalLosses}
                        {c.totalTies > 0 ? `–${c.totalTies}` : ''}
                      </strong>
                      <span className="sub-note">
                        {fmt(c.winPct * 100, 1)}% · Luck {fmtSigned(c.totalLuckDelta, 1)}W
                      </span>
                    </td>
                    <td className="num mono">
                      <strong>{fmt(c.expectedWinPct * 100, 1)}%</strong>
                      <span className="sub-note">{fmt(c.totalExpectedWins, 1)} xW</span>
                    </td>
                    <td className="num mono">
                      {c.playoffPpg != null && c.playoffClutchDelta != null ? (
                        <>
                          <strong className={c.playoffClutchDelta >= 3 ? 'pos' : c.playoffClutchDelta <= -3 ? 'neg' : ''}>
                            {fmtSigned(c.playoffClutchDelta, 1)} PPG
                          </strong>
                          <span className="sub-note">
                            {c.playoffWins}-{c.playoffLosses} PO · {fmt(c.playoffPpg, 1)}/wk
                          </span>
                        </>
                      ) : (
                        <span className="muted-text">No PO games</span>
                      )}
                    </td>
                    <td className="num mono">
                      <strong>{fmt(c.careerPpg, 1)}</strong>
                      <span className="sub-note">{fmt(c.totalPointsFor, 0)} PF</span>
                    </td>
                    <td>
                      <div className="peak-cell">
                        <span className="year-tag">{c.bestTeam.season}</span>
                        <span>{c.bestTeam.teamName}</span>
                        <strong className="mono accent">({fmt(c.bestTeam.overallDominanceScore, 1)})</strong>
                      </div>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={8}>
                        <div className="career-drawer">
                          <div className="career-drawer-head">
                            <span className="detail-lbl">
                              SEASON-BY-SEASON ARC · AVG REG RATING {fmt(c.avgRegScore, 1)}
                            </span>
                            {onInspectRivalries && (
                              <button
                                type="button"
                                className="drawer-action-btn"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onInspectRivalries(c.ownerKey)
                                }}
                              >
                                <Swords size={11} />
                                <span>Inspect H2H Rivalries →</span>
                              </button>
                            )}
                          </div>
                          <div className="po-log-chips">
                            {c.teams.map((t) => (
                              <span
                                key={`${t.season}-${t.rosterId}`}
                                className={`po-game-chip ${t.isChampion ? 'champ-chip' : t.playoffFinish != null && t.playoffFinish <= 3 ? 'w' : ''}`}
                              >
                                <strong>{t.season}</strong> {t.teamName} · {t.actualWins}–{t.actualLosses} (
                                {fmt(t.expectedWinPct * 100, 0)}% xW) · Reg <strong>{fmt(t.regDominanceScore, 1)}</strong>{' '}
                                · <span className={t.isChampion ? 'gold-inline' : 'muted-text'}>{seasonTagFinish(t)}</span>
                              </span>
                            ))}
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

      <div className="mobile-only mobile-card-list">
        {sorted.map((c, idx) => {
          const isOpen = expandedKey === c.ownerKey
          return (
            <div
              key={c.ownerKey}
              className="m-card"
              onClick={() => setExpandedKey(isOpen ? null : c.ownerKey)}
            >
              <div className="m-card-top">
                <div className="m-card-identity">
                  <span className={`m-card-rank ${idx === 0 ? 'gold' : idx < 3 ? 'top' : ''}`}>#{idx + 1}</span>
                  {c.avatarUrl ? (
                    <img src={c.avatarUrl} alt="" className="avatar" />
                  ) : (
                    <div className="avatar-fallback">{c.ownerName.charAt(0).toUpperCase()}</div>
                  )}
                  <div className="m-card-names">
                    <strong>{c.ownerName}</strong>
                    <span>{c.seasonsPlayed} seasons · {c.finalsAppearances} Finals</span>
                  </div>
                </div>
                {c.championships > 0 ? (
                  <span className="pill champ"><Crown size={10} /> {c.championships}× Title</span>
                ) : (
                  <span className="pill neutral">0 Titles</span>
                )}
              </div>
              <div className="m-card-metrics-grid">
                <div className="m-metric-cell highlight">
                  <span className="m-metric-label">CAREER xW%</span>
                  <strong className="m-metric-val accent">{fmt(c.expectedWinPct * 100, 1)}%</strong>
                  <span className="m-metric-sub">{fmt(c.totalExpectedWins, 1)} xW</span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">CAREER W-L</span>
                  <strong className="m-metric-val">{c.totalWins}-{c.totalLosses}</strong>
                  <span className="m-metric-sub">Luck {fmtSigned(c.totalLuckDelta, 1)}W</span>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">PO CLUTCH</span>
                  <strong
                    className={`m-metric-val ${
                      c.playoffClutchDelta != null && c.playoffClutchDelta >= 3
                        ? 'pos'
                        : c.playoffClutchDelta != null && c.playoffClutchDelta <= -3
                          ? 'neg'
                          : ''
                    }`}
                  >
                    {c.playoffClutchDelta != null ? `${fmtSigned(c.playoffClutchDelta, 1)}` : '--'}
                  </strong>
                  <span className="m-metric-sub">
                    {c.playoffPpg != null ? `${c.playoffWins}-${c.playoffLosses} PO` : 'No PO'}
                  </span>
                </div>
              </div>

              {isOpen && (
                <div className="m-po-drawer">
                  <div className="career-drawer-head">
                    <span className="detail-lbl">SEASONS · AVG REG {fmt(c.avgRegScore, 1)}</span>
                    {onInspectRivalries && (
                      <button
                        type="button"
                        className="drawer-action-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onInspectRivalries(c.ownerKey)
                        }}
                      >
                        <Swords size={11} />
                        <span>H2H Rivalries →</span>
                      </button>
                    )}
                  </div>
                  <div className="po-log-chips">
                    {c.teams.map((t) => (
                      <span
                        key={`${t.season}-${t.rosterId}`}
                        className={`po-game-chip ${t.isChampion ? 'champ-chip' : t.playoffFinish != null && t.playoffFinish <= 3 ? 'w' : ''}`}
                      >
                        <strong>{t.season}</strong> {t.actualWins}-{t.actualLosses} · Reg{' '}
                        <strong>{fmt(t.regDominanceScore, 1)}</strong> · {seasonTagFinish(t)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
