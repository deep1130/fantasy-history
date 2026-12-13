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
            <span className="method-tag">2. TRIMMED-MEAN BASE + #1 SEPARATION</span>
            <h4>Outlier-Proof Baseline · One-Way #1 Bonus</h4>
            <p>
              Each team starts with a self-contained <strong>Base Rating (0–100)</strong>: <strong>40% xW%</strong> +{' '}
              <strong>35% PPG vs. Trimmed-Mean Baseline</strong> (dropping top/bottom outliers) +{' '}
              <strong>25% Actual Win %</strong>. Only a season&apos;s <strong>#1</strong> team earns a{' '}
              <strong>+0.45 × (#1 − #2)</strong> separation bonus—never penalizing #2..#N.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. FORMULA PRESETS (/100)</span>
            <h4>Balanced · Reg Season · Playoff Monster · Juggernaut</h4>
            <p>
              <strong>Balanced:</strong> 80% Reg Rating + smoothed podium (+20 Champ, +11 2nd, +6 3rd, +3 4th).{' '}
              <strong>Reg Season:</strong> Base + #1 separation. <strong>Playoff Monster:</strong> 60% Reg + 40%
              Playoffs (Podium + Playoff PPG vs. baseline, crediting R1 byes). <strong>Juggernaut:</strong> 100% PPG vs.
              baseline.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. WORST TEAMS (UNIFIED SCALE)</span>
            <h4>Same 0–100 Ruler · Completed Non-Playoff Teams</h4>
            <p>
              Ranks completed non-playoff seasons lowest-to-highest on the exact same <strong>Base Rating</strong> (no
              neighbor-gap distortion when two teams tank in the same year, and unfinished in-season teams are excluded).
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
