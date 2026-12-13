import { useMemo, useState } from 'react'
import { ArrowUpDown, Crown } from 'lucide-react'
import type { LeagueHistoryAnalysis } from '../historyEngine'

type CareerSort = 'titles' | 'xwPct' | 'winPct' | 'ppg' | 'clutch' | 'peak' | 'luck'

interface Props {
  analysis: LeagueHistoryAnalysis
  onInspectRivalries?: (ownerKey: string) => void
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

export function CareerLeaderboardView({ analysis, onInspectRivalries }: Props) {
  const [sortBy, setSortBy] = useState<CareerSort>('titles')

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
            {sorted.map((c, idx) => (
              <tr
                key={c.ownerKey}
                className={onInspectRivalries ? 'clickable-row' : ''}
                onClick={() => onInspectRivalries?.(c.ownerKey)}
                title={onInspectRivalries ? `Click to view ${c.ownerName}'s H2H rivalries` : undefined}
              >
                <td className="rank-cell">
                  <span className={`rank-num ${idx === 0 ? 'gold' : idx < 3 ? 'top' : ''}`}>{idx + 1}</span>
                </td>
                <td>
                  <div className="team-cell">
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
                        {c.playoffWins}-{c.playoffLosses} PO · {fmt(c.playoffPpg, 1)}/g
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
            ))}
          </tbody>
        </table>
      </div>

      <div className="mobile-only mobile-card-list">
        {sorted.map((c, idx) => (
          <div
            key={c.ownerKey}
            className="m-card"
            onClick={() => onInspectRivalries?.(c.ownerKey)}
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
          </div>
        ))}
      </div>
    </div>
  )
}
