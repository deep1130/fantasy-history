import { useState } from 'react'
import { ChevronDown, TrendingUp } from 'lucide-react'

export function MethodologySection() {
  const [open, setOpen] = useState(true)

  return (
    <section className="methodology-box">
      <button
        type="button"
        className="methodology-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <div className="methodology-title">
          <TrendingUp size={15} className="accent" />
          <div>
            <span className="eyebrow">HOW IT WORKS &amp; METHODOLOGY</span>
            <h3>How Greatest Teams, Formula Presets, Playoff Clutch &amp; Rivalries are calculated</h3>
          </div>
        </div>
        <ChevronDown size={16} className={`method-chev ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <div className="methodology-grid">
          <div className="method-card">
            <span className="method-tag">1. EXPECTED WIN % (xW%)</span>
            <h4>Schedule-Free &amp; Cusp-Smoothed</h4>
            <p>
              Every week in a Median league awards 2 expected games: <strong>50% H2H All-Play</strong> (fraction of the
              other N−1 teams you outscored) + <strong>50% Cusp-Smoothed Median</strong> (logistic win probability
              around the median cut, preserving zero-sum league luck). H2H-only leagues use 100% All-Play.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">2. 50/50 DOMINANCE + #1 SEPARATION</span>
            <h4>Outlier-Proof · Calibrated Against Top Contenders</h4>
            <p>
              Each team starts with a schedule-free <strong>Base Rating</strong>: <strong>50% Expected Win %</strong> +{' '}
              <strong>50% PPG vs. Trimmed-Mean Baseline</strong> (dropping top/bottom outliers so tankers can&apos;t
              skew scoring). Then <strong>#1</strong> earns <code>+0.75 × (#1 − #2)</code>, while non-#1 teams use a
              smoothly capped contender gap (max <code>−10</code> pts, eliminating <code>0.0</code> clamping).
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. FORMULA PRESETS (/100)</span>
            <h4>Balanced · Reg Season · Playoff Monster · Juggernaut</h4>
            <p>
              <strong>Balanced:</strong> 80% Reg Rating + smoothed podium (+20 Champ, +11 2nd, +6 3rd, +3 4th).{' '}
              <strong>Reg Season:</strong> pure 50/50 + contender separation. <strong>Playoff Monster:</strong> 30% Reg
              + 70% Playoffs (Podium + Playoff PPG + Playoff MOV, crediting R1 byes). <strong>Juggernaut:</strong> 100%
              Trimmed-Mean PPG Rating.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. WORST TEAMS (FLOOR RATING)</span>
            <h4>40% xW% · 35% Trimmed-Mean PPG · 25% Actual W%</h4>
            <p>
              Ranks completed non-playoff seasons lowest-to-highest purely on their own floor (no neighbor-gap
              distortion when two teams tank in the same year), alongside <strong>Bottom-3 Weeks</strong> and weekly
              score sparklines.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">5. CONSISTENCY &amp; ERA-FAIR CLUTCH</span>
            <h4>Volatility &amp; Risers vs Chokers</h4>
            <p>
              Click any team or owner row to inspect weekly volatility (<strong>±pts/wk</strong>) and season arcs. On{' '}
              <strong>All-Time Owners</strong>, <strong>Playoff Clutch Δ</strong> compares each title-bracket playoff
              week against that team&apos;s <strong>own regular-season PPG in that season</strong> (immune to lineup/era
              changes).
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">6. ALL-TIME H2H RIVALRIES</span>
            <h4>Owner vs Owner Across Every Season</h4>
            <p>
              Aggregates every regular-season and winners-bracket playoff head-to-head matchup across all linked seasons
              by Sleeper <code>owner_id</code>, identifying each manager&apos;s <strong>Biggest Victim</strong> and{' '}
              <strong>Biggest Nemesis</strong> (min. 3 games when available).
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
