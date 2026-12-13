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
            <h4>True Schedule-Free Win Rate</h4>
            <p>
              Every week in a league with Median scoring awards 2 expected games: <strong>50% H2H All-Play</strong>{' '}
              (fraction of the other N−1 teams you outscored) + <strong>50% Median</strong> (1.0 for finishing top half,
              0.0 for bottom half). H2H-only leagues use 100% All-Play.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">2. 50/50 DOMINANCE + #1 SEPARATION</span>
            <h4>Zero Magic Cutoffs · Rewards Being Alone at #1</h4>
            <p>
              Each team starts with a scale-free <strong>Base Rating</strong>: <strong>50% Expected Win %</strong> +{' '}
              <strong>50% Scoring Z-Rating</strong> (<code>50 + 20 × PPG Z-Score</code>). Then we add{' '}
              <strong>half the gap</strong> to the best other team in that season (<code>+0.5 × (Base − #2)</code> for
              #1; <code>−0.5 × (#1 − Base)</code> for everyone else).
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. FORMULA PRESETS (/100)</span>
            <h4>Balanced · Reg Season · Playoff Monster · Juggernaut</h4>
            <p>
              <strong>Balanced:</strong> 80% Reg Rating + 20 pts for winning the Championship (+5 2nd, +2 3rd).{' '}
              <strong>Reg Season:</strong> pure 50/50 + #1 separation. <strong>Playoff Monster:</strong> 60% Reg + 40%
              Playoffs (Title + Playoff Scoring Z-Rating). <strong>Juggernaut:</strong> 100% Scoring Z-Rating vs league.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. WORST TEAMS (SYMMETRIC MIRROR)</span>
            <h4>Exact Mirror of Greatest Teams (Lower = Worse)</h4>
            <p>
              Uses the exact same <strong>Base Rating</strong>, plus half the gap vs the{' '}
              <strong>worst other team</strong> in that season (<code>Base + 0.5 × (Base − Worst Other)</code>). Teams
              that finish dead last by a wide margin drop to the lowest ratings (<strong>~5–20</strong>).
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">5. CONSISTENCY &amp; PLAYOFF CLUTCH</span>
            <h4>Volatility &amp; Risers vs Chokers</h4>
            <p>
              Click any team row to inspect weekly scoring volatility (<strong>±pts/wk</strong>) and{' '}
              <strong>Top-3 weeks</strong>. On <strong>All-Time Owners</strong>, <strong>Playoff Clutch Δ</strong>{' '}
              compares an owner&apos;s career Winners-Bracket Playoff PPG against their Regular-Season Career PPG.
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
