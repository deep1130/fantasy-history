import { Scale } from 'lucide-react'
import type { SeasonTeamRecord, WeeklyTeamLog } from '../historyEngine'
import type { FormulaPreset } from './GreatestTeamsView'

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

export function WeeklySparkline({ log, compact = false }: { log: WeeklyTeamLog[]; compact?: boolean }) {
  if (log.length === 0) return null
  const height = compact ? 38 : 48
  const barW = compact ? 10 : 12
  const gap = 3
  const width = log.length * (barW + gap) - gap
  const allVals = log.flatMap((w) => [w.pts, w.weekAvg]).filter((v) => v > 0)
  const maxVal = Math.max(...allVals, 1) * 1.06
  const minVal = Math.max(0, Math.min(...allVals) * 0.65)
  const span = Math.max(1, maxVal - minVal)
  const yOf = (v: number) => height - Math.max(3, ((v - minVal) / span) * (height - 4))
  const avgLine =
    log.reduce((s, w) => s + w.weekAvg, 0) / Math.max(1, log.length)
  const avgY = yOf(avgLine)

  return (
    <div className="sparkline-wrap" aria-label="Weekly scoring sparkline">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="sparkline-svg"
        role="img"
      >
        <line
          x1={0}
          y1={avgY}
          x2={width}
          y2={avgY}
          stroke="rgba(148, 163, 184, 0.35)"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        {log.map((w, i) => {
          const x = i * (barW + gap)
          const y = yOf(w.pts)
          const h = Math.max(3, height - y)
          const fill =
            w.wonH2h === true
              ? 'var(--lucky)'
              : w.wonH2h === false
                ? 'var(--unlucky)'
                : 'var(--accent)'
          const medNote =
            w.beatMedian === true ? ' · Beat Med' : w.beatMedian === false ? ' · Lost Med' : ''
          const resNote = w.wonH2h === true ? 'W' : w.wonH2h === false ? 'L' : 'T'
          return (
            <rect
              key={w.week}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={2}
              fill={fill}
              fillOpacity={0.85}
            >
              <title>{`W${w.week}: ${fmt(w.pts, 1)} pts (${resNote}${medNote} · Wk Avg ${fmt(w.weekAvg, 1)})`}</title>
            </rect>
          )
        })}
      </svg>
      <div className="sparkline-meta">
        <span>W1–W{log[log.length - 1]?.week}</span>
        <span>Dashed = Lg Avg ({fmt(avgLine, 0)}) · Green W / Red L</span>
      </div>
    </div>
  )
}

interface Props {
  team: SeasonTeamRecord
  preset: FormulaPreset
  isWorst: boolean
  isCompared: boolean
  onToggleCompare: (teamKey: string) => void
  compact?: boolean
}

export function TeamDetailDrawer({
  team: t,
  preset,
  isWorst,
  isCompared,
  onToggleCompare,
  compact = false,
}: Props) {
  const teamKey = `${t.season}-${t.rosterId}`

  const renderBreakdown = () => {
    if (isWorst) {
      return (
        <div className="breakdown-pills">
          <span className="bd-pill">
            40% xW <strong>{fmt(t.expectedWinPct * 100, 1)}</strong>
          </span>
          <span className="bd-pill">
            35% PPG <strong>{fmt(t.scoringRating, 1)}</strong>
          </span>
          <span className="bd-pill">
            25% W–L <strong>{fmt(t.actualWinPct * 100, 1)}</strong>
          </span>
          <span className="bd-pill total bad">= {fmt(t.worstTeamScore, 1)} Floor</span>
        </div>
      )
    }
    if (preset === 'juggernaut') {
      return (
        <div className="breakdown-pills">
          <span className="bd-pill">
            PPG vs Rest <strong>{fmtSigned(t.pctOverRest, 1)}%</strong>
          </span>
          <span className="bd-pill">
            Trimmed-Mean Curve <strong>{fmt(t.scoringRating, 1)}</strong>
          </span>
          <span className="bd-pill total">= {fmt(t.juggernautScore, 1)}</span>
        </div>
      )
    }
    if (preset === 'playoffMonster') {
      return (
        <div className="breakdown-pills">
          <span className="bd-pill">
            30% Reg <strong>{fmt(t.regDominanceScore * 0.3, 1)}</strong>
          </span>
          <span className="bd-pill">
            Podium <strong>+{t.pmFinishPts}</strong>
          </span>
          <span className="bd-pill">
            PO PPG &amp; MOV <strong>+{fmt(t.pmPerfPts, 1)}</strong>
          </span>
          <span className="bd-pill total">= {fmt(t.playoffMonsterScore, 1)}</span>
        </div>
      )
    }
    if (preset === 'regSeason') {
      return (
        <div className="breakdown-pills">
          <span className="bd-pill">
            50% xW <strong>{fmt(t.expectedWinPct * 100, 1)}</strong>
          </span>
          <span className="bd-pill">
            50% PPG <strong>{fmt(t.scoringRating, 1)}</strong>
          </span>
          <span className="bd-pill">
            Contender Gap{' '}
            <strong className={t.contenderGapAdj >= 0 ? 'pos' : 'neg'}>
              {fmtSigned(t.contenderGapAdj, 1)}
            </strong>
          </span>
          <span className="bd-pill total">= {fmt(t.regDominanceScore, 1)} Reg</span>
        </div>
      )
    }
    return (
      <div className="breakdown-pills">
        <span className="bd-pill">
          Base <strong>{fmt(t.baseRegScore, 1)}</strong> (xW {fmt(t.expectedWinPct * 100, 0)} · PPG{' '}
          {fmt(t.scoringRating, 0)})
        </span>
        <span className="bd-pill">
          Gap{' '}
          <strong className={t.contenderGapAdj >= 0 ? 'pos' : 'neg'}>
            {fmtSigned(t.contenderGapAdj, 1)}
          </strong>
        </span>
        <span className="bd-pill">
          80% Reg <strong>{fmt(t.regDominanceScore * 0.8, 1)}</strong>
        </span>
        <span className="bd-pill">
          Playoffs <strong>+{t.balancedFinishPts}</strong>
        </span>
        <span className="bd-pill total">= {fmt(t.overallDominanceScore, 1)}</span>
      </div>
    )
  }

  return (
    <div className={`detail-drawer-stack ${compact ? 'is-compact' : ''}`}>
      <div className="detail-top-bar">
        <div>
          <span className="detail-lbl">SCORE BREAKDOWN</span>
          {renderBreakdown()}
        </div>
        <button
          type="button"
          className={`drawer-action-btn ${isCompared ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            onToggleCompare(teamKey)
          }}
        >
          <Scale size={11} />
          <span>{isCompared ? 'Pinned for Compare' : 'Compare Team'}</span>
        </button>
      </div>

      <div className="detail-grid">
        <div>
          <span className="detail-lbl">WEEKLY TRAJECTORY &amp; PROFILE</span>
          <WeeklySparkline log={t.weeklyLog} compact={compact} />
          <p className="detail-profile-line">
            <strong>{fmt(t.pointsFor, 1)} PF</strong> ({fmt(t.ppg, 1)} ± {fmt(t.scoreStdDev, 1)}/wk) · Top-3:{' '}
            <strong>{t.top3Weeks}</strong> · Bot-3: <strong>{t.bottom3Weeks}</strong> · Range:{' '}
            <strong>
              {fmt(t.lowestWeek, 0)}–{fmt(t.highestWeek, 0)}
            </strong>{' '}
            · Luck:{' '}
            <strong className={t.luckDelta >= 0 ? 'pos' : 'neg'}>{fmtSigned(t.luckDelta, 1)}W</strong>
          </p>
        </div>
        <div>
          <span className="detail-lbl">
            PLAYOFF LOG{t.hadFirstRoundBye ? ' · EARNED R1 BYE' : ''}
          </span>
          {t.playoffGames.length > 0 ? (
            <div className="po-log-chips">
              {t.playoffGames.map((g) => (
                <span key={`${g.round}-${g.week}`} className={`po-game-chip ${g.won ? 'w' : 'l'}`}>
                  W{g.week} {g.placementMatch === 1 ? 'FINAL' : `R${g.round}`}:{' '}
                  <strong>{g.won ? 'W' : 'L'}</strong> {fmt(g.points, 1)}–{fmt(g.oppPoints, 1)} vs{' '}
                  {g.oppTeamName} ({fmtSigned(g.margin, 1)})
                </span>
              ))}
            </div>
          ) : (
            <p className="muted-text">
              {t.isPendingPlayoffs
                ? 'Playoffs have not concluded yet for this season.'
                : 'Did not play in winners bracket.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
