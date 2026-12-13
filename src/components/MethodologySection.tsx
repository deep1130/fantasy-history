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
            <span className="method-tag">2. FORMAT-FREE GAP &amp; Z-SCORE</span>
            <h4>Normalized Across Scoring &amp; League Sizes</h4>
            <p>
              Every team&apos;s scoring dominance blends <strong>PF % over the rest of the league</strong> with{' '}
              <strong>league Z-score (standard deviations above mean)</strong>, and grades <strong>PPG gap over #2</strong>{' '}
              as a <strong>% of league average PPG</strong>—making Standard, PPR, Superflex, and 10T–14T eras directly
              comparable.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. FORMULA PRESETS (/100)</span>
            <h4>Balanced · Reg Season · Playoff Monster · Juggernaut</h4>
            <p>
              <strong>Balanced:</strong> 80% Reg (xW%, xW Gap, Field Z+%, % PPG Gap) + 20% &quot;Just Win&quot; Playoffs
              (18 Title + max 2 MOV). <strong>Playoff Monster:</strong> 60% Reg + 40% Playoffs (weighted by playoff wins
              to guard against 1-game flukes). <strong>Juggernaut:</strong> 45% Field + 35% % PPG Gap + 20% xW%.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. HALL OF SHAME (WORST EVER)</span>
            <h4>Mirror Image of Greatest Teams</h4>
            <p>
              The <strong>Worst</strong> filter ranks all-time worst seasons out of 100 by combining below-50%{' '}
              <strong>Expected Win % (30%)</strong>, below-field <strong>PF % + Z-score (25%)</strong>,{' '}
              <strong>dead-last gaps</strong> below 2nd-to-last in <strong>% PPG (15%)</strong> &amp;{' '}
              <strong>xW% (15%)</strong>, and actual win rate (15%).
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
