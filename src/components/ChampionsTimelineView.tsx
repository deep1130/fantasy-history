import { Crown, Flame, TrendingUp } from 'lucide-react'
import type { LeagueHistoryAnalysis } from '../historyEngine'

interface Props {
  analysis: LeagueHistoryAnalysis
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

export function ChampionsTimelineView({ analysis }: Props) {
  return (
    <div className="champions-grid">
      {analysis.seasons.map((s) => {
        const champ = s.champion
        const runner = s.runnerUp
        const regKing = s.regSeasonKing
        const isPending = !champ

        return (
          <div key={s.season} className={`season-card ${isPending ? 'is-live' : ''}`}>
            <div className="season-card-head">
              <div className="season-year-group">
                <strong className="season-year">{s.season}</strong>
                <span className="season-meta-pill">
                  {s.nTeams} Teams · {s.regWeeksPlayed} Reg Wks{s.hasMedian ? ' · Median' : ''}
                </span>
              </div>
              {isPending ? (
                <span className="pill pending"><Flame size={10} /> IN PROGRESS</span>
              ) : (
                <span className="pill champ"><Crown size={10} /> CHAMPION</span>
              )}
            </div>

            {champ ? (
              <div className="season-champ-body">
                <div className="champ-identity">
                  {champ.avatarUrl ? (
                    <img src={champ.avatarUrl} alt="" className="avatar lg" />
                  ) : (
                    <div className="avatar-fallback lg">{champ.ownerName.charAt(0).toUpperCase()}</div>
                  )}
                  <div>
                    <h3 className="champ-name">{champ.teamName}</h3>
                    <span className="champ-owner">
                      {champ.ownerName} · {champ.actualWins}–{champ.actualLosses} · {fmt(champ.expectedWinPct * 100, 1)}% xW · {fmt(champ.ppg, 1)} PPG
                    </span>
                  </div>
                  <div className="champ-score-box">
                    <span className="detail-lbl">OVERALL</span>
                    <strong className="score-badge elite">{fmt(champ.overallDominanceScore, 1)}</strong>
                  </div>
                </div>

                {s.championshipGame && runner && (
                  <div className="final-box">
                    <span className="detail-lbl">CHAMPIONSHIP FINAL (WEEK {s.championshipGame.week})</span>
                    <div className="final-line">
                      <strong>{champ.teamName} {fmt(s.championshipGame.points, 1)}</strong>
                      <span className="muted-text">def.</span>
                      <span>{runner.teamName} ({runner.ownerName}) {fmt(s.championshipGame.oppPoints, 1)}</span>
                      <span className="pos mono">({fmtSigned(s.championshipGame.margin, 1)})</span>
                    </div>
                  </div>
                )}

                {regKing && regKing.rosterId !== champ.rosterId && (
                  <div className="reg-king-callout">
                    <TrendingUp size={12} />
                    <span>
                      Reg Season #1: <strong>{regKing.teamName}</strong> ({regKing.ownerName}) · Reg Score{' '}
                      <strong>{fmt(regKing.regDominanceScore, 1)}</strong> ({fmt(regKing.expectedWinPct * 100, 1)}% xW,{' '}
                      {fmtSigned(regKing.pfGapVsNext, 0)} pts vs #2) — finished{' '}
                      {regKing.playoffFinish ? `#${regKing.playoffFinish}` : 'out of playoffs'}
                    </span>
                  </div>
                )}
              </div>
            ) : regKing ? (
              <div className="season-champ-body">
                <div className="champ-identity">
                  {regKing.avatarUrl ? (
                    <img src={regKing.avatarUrl} alt="" className="avatar lg" />
                  ) : (
                    <div className="avatar-fallback lg">{regKing.ownerName.charAt(0).toUpperCase()}</div>
                  )}
                  <div>
                    <h3 className="champ-name">{regKing.teamName}</h3>
                    <span className="champ-owner">
                      Current #1 Contender · {regKing.ownerName} · {regKing.actualWins}–{regKing.actualLosses} ·{' '}
                      {fmt(regKing.expectedWinPct * 100, 1)}% xW · {fmtSigned(regKing.pfGapVsNext, 0)} pts vs #2
                    </span>
                  </div>
                  <div className="champ-score-box">
                    <span className="detail-lbl">REG SCORE</span>
                    <strong className="score-badge elite">{fmt(regKing.regDominanceScore, 1)}</strong>
                  </div>
                </div>
                {regKing.projectedOverallIfChamp != null && (
                  <div className="reg-king-callout">
                    <TrendingUp size={12} />
                    <span>
                      Playoffs pending — winning the {s.season} title projects to{' '}
                      <strong>~{fmt(regKing.projectedOverallIfChamp, 1)} / 100</strong> Overall Dominance.
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
