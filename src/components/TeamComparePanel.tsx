import { ArrowLeftRight, Crown, Scale, X } from 'lucide-react'
import type { SeasonTeamRecord } from '../historyEngine'
import { WeeklySparkline } from './TeamDetailDrawer'

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

function finishLabel(t: SeasonTeamRecord): string {
  if (t.isPendingPlayoffs) return 'In Season'
  if (t.isChampion) return 'Champion'
  if (t.playoffFinish != null) return `#${t.playoffFinish} Playoffs`
  return 'Missed PO'
}

interface Props {
  teamA: SeasonTeamRecord | null
  teamB: SeasonTeamRecord | null
  allTeams: SeasonTeamRecord[]
  onSelectA: (key: string) => void
  onSelectB: (key: string) => void
  onSwap: () => void
  onClear: () => void
}

export function TeamComparePanel({
  teamA,
  teamB,
  allTeams,
  onSelectA,
  onSelectB,
  onSwap,
  onClear,
}: Props) {
  if (!teamA && !teamB) return null

  const sortedOptions = [...allTeams].sort(
    (a, b) => b.overallDominanceScore - a.overallDominanceScore || b.regDominanceScore - a.regDominanceScore,
  )

  if (teamA && !teamB) {
    return (
      <div className="compare-banner">
        <div className="compare-banner-left">
          <Scale size={14} className="accent" />
          <span>
            Comparing <strong>{teamA.season} {teamA.teamName}</strong> — click{' '}
            <strong>Compare</strong> on any other row or pick a 2nd team:
          </span>
        </div>
        <div className="compare-banner-right">
          <select
            className="season-select"
            value=""
            onChange={(e) => {
              if (e.target.value) onSelectB(e.target.value)
            }}
            aria-label="Pick second team to compare"
          >
            <option value="">Pick 2nd team…</option>
            {sortedOptions
              .filter((t) => `${t.season}-${t.rosterId}` !== `${teamA.season}-${teamA.rosterId}`)
              .map((t) => (
                <option key={`${t.season}-${t.rosterId}`} value={`${t.season}-${t.rosterId}`}>
                  {t.season} {t.teamName} ({t.ownerName} · {t.actualWins}-{t.actualLosses})
                </option>
              ))}
          </select>
          <button type="button" className="compare-close-btn" onClick={onClear} title="Close compare">
            <X size={13} />
          </button>
        </div>
      </div>
    )
  }

  if (!teamA || !teamB) return null

  const metrics: Array<{
    label: string
    aText: string
    bText: string
    aVal: number
    bVal: number
    lowerIsBetter?: boolean
  }> = [
    {
      label: 'BALANCED OVERALL',
      aText: fmt(teamA.overallDominanceScore, 1),
      bText: fmt(teamB.overallDominanceScore, 1),
      aVal: teamA.overallDominanceScore,
      bVal: teamB.overallDominanceScore,
    },
    {
      label: 'REG SEASON RATING',
      aText: fmt(teamA.regDominanceScore, 1),
      bText: fmt(teamB.regDominanceScore, 1),
      aVal: teamA.regDominanceScore,
      bVal: teamB.regDominanceScore,
    },
    {
      label: 'PLAYOFF MONSTER',
      aText: fmt(teamA.playoffMonsterScore, 1),
      bText: fmt(teamB.playoffMonsterScore, 1),
      aVal: teamA.playoffMonsterScore,
      bVal: teamB.playoffMonsterScore,
    },
    {
      label: 'ACTUAL RECORD',
      aText: `${teamA.actualWins}–${teamA.actualLosses} (${fmt(teamA.actualWinPct * 100, 1)}%)`,
      bText: `${teamB.actualWins}–${teamB.actualLosses} (${fmt(teamB.actualWinPct * 100, 1)}%)`,
      aVal: teamA.actualWinPct,
      bVal: teamB.actualWinPct,
    },
    {
      label: 'EXPECTED xW%',
      aText: `${fmt(teamA.expectedWinPct * 100, 1)}% (#${teamA.xwRank})`,
      bText: `${fmt(teamB.expectedWinPct * 100, 1)}% (#${teamB.xwRank})`,
      aVal: teamA.expectedWinPct,
      bVal: teamB.expectedWinPct,
    },
    {
      label: 'PPG vs REST OF LG',
      aText: `${fmtSigned(teamA.pctOverRest, 1)}% (${fmt(teamA.ppg, 1)}/wk)`,
      bText: `${fmtSigned(teamB.pctOverRest, 1)}% (${fmt(teamB.ppg, 1)}/wk)`,
      aVal: teamA.pctOverRest,
      bVal: teamB.pctOverRest,
    },
    {
      label: 'PPG GAP vs #2 / #1',
      aText: `${fmtSigned(teamA.ppgGapVsNext, 1)}/wk (#${teamA.pfRank})`,
      bText: `${fmtSigned(teamB.ppgGapVsNext, 1)}/wk (#${teamB.pfRank})`,
      aVal: teamA.ppgGapVsNext,
      bVal: teamB.ppgGapVsNext,
    },
    {
      label: 'TOP-3 / BOT-3 WKS',
      aText: `${teamA.top3Weeks} Top · ${teamA.bottom3Weeks} Bot`,
      bText: `${teamB.top3Weeks} Top · ${teamB.bottom3Weeks} Bot`,
      aVal: teamA.top3Weeks - teamA.bottom3Weeks,
      bVal: teamB.top3Weeks - teamB.bottom3Weeks,
    },
    {
      label: 'WEEKLY VOLATILITY',
      aText: `±${fmt(teamA.scoreStdDev, 1)} pts`,
      bText: `±${fmt(teamB.scoreStdDev, 1)} pts`,
      aVal: teamA.scoreStdDev,
      bVal: teamB.scoreStdDev,
      lowerIsBetter: true,
    },
    {
      label: 'PLAYOFF PPG',
      aText: teamA.playoffPpg != null ? `${fmt(teamA.playoffPpg, 1)}/wk (${finishLabel(teamA)})` : finishLabel(teamA),
      bText: teamB.playoffPpg != null ? `${fmt(teamB.playoffPpg, 1)}/wk (${finishLabel(teamB)})` : finishLabel(teamB),
      aVal: teamA.playoffPpg ?? -1,
      bVal: teamB.playoffPpg ?? -1,
    },
  ]

  const keyA = `${teamA.season}-${teamA.rosterId}`
  const keyB = `${teamB.season}-${teamB.rosterId}`

  return (
    <section className="compare-card" aria-label="Side-by-side team comparison">
      <div className="compare-head">
        <div className="compare-title">
          <Scale size={14} className="accent" />
          <span className="eyebrow">HEAD-TO-HEAD TEAM COMPARISON</span>
        </div>
        <div className="compare-actions">
          <button type="button" className="compare-mini-btn" onClick={onSwap} title="Swap teams">
            <ArrowLeftRight size={12} /> Swap
          </button>
          <button type="button" className="compare-close-btn" onClick={onClear} title="Close comparison">
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="compare-teams-header">
        {[
          { team: teamA, key: keyA, onChange: onSelectA },
          { team: teamB, key: keyB, onChange: onSelectB },
        ].map(({ team, key, onChange }, sideIdx) => (
          <div key={sideIdx} className="compare-team-col">
            <div className="compare-team-top">
              {team.avatarUrl ? (
                <img src={team.avatarUrl} alt="" className="avatar" />
              ) : (
                <div className="avatar-fallback">{team.ownerName.charAt(0).toUpperCase()}</div>
              )}
              <div className="compare-select-wrap">
                <select
                  className="season-select compare-select"
                  value={key}
                  onChange={(e) => onChange(e.target.value)}
                  aria-label={`Select team ${sideIdx + 1}`}
                >
                  {sortedOptions.map((opt) => {
                    const k = `${opt.season}-${opt.rosterId}`
                    return (
                      <option key={k} value={k}>
                        {opt.season} {opt.teamName} ({opt.ownerName})
                      </option>
                    )
                  })}
                </select>
                <span className="team-sub">
                  {team.ownerName} · {team.nTeams}T · {team.isChampion && <Crown size={10} className="gold-inline" />}{' '}
                  {finishLabel(team)}
                </span>
              </div>
            </div>
            <WeeklySparkline log={team.weeklyLog} compact />
          </div>
        ))}
      </div>

      <div className="compare-metrics-grid">
        {metrics.map((m) => {
          const eps = 0.05
          const aBetter = m.lowerIsBetter ? m.aVal < m.bVal - eps : m.aVal > m.bVal + eps
          const bBetter = m.lowerIsBetter ? m.bVal < m.aVal - eps : m.bVal > m.aVal + eps
          return (
            <div key={m.label} className="compare-metric-row">
              <strong className={`mono ${aBetter ? 'pos' : ''}`}>{m.aText}</strong>
              <span className="compare-metric-lbl">{m.label}</span>
              <strong className={`mono right ${bBetter ? 'pos' : ''}`}>{m.bText}</strong>
            </div>
          )
        })}
      </div>
    </section>
  )
}
