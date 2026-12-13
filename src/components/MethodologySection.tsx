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
            <span className="method-tag">2. 50/50 REGULAR SEASON RATING (0–100)</span>
            <h4>50 = League Average · Zero Magic Cutoffs</h4>
            <p>
              Regular Season Rating is an exact <strong>50/50 split</strong> of <strong>Expected Win % (0–100)</strong>{' '}
              and <strong>Scoring Z-Rating</strong> (<code>50 + 20 × PPG Z-Score</code>). Both metrics are scale-free,
              so Standard, PPR, Superflex, and 8T–16T eras compare cleanly with <strong>50</strong> always equal to an
              average team.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. FORMULA PRESETS (/100)</span>
            <h4>Balanced · Reg Season · Playoff Monster · Juggernaut</h4>
            <p>
              <strong>Balanced:</strong> 80% Reg Rating + 20 pts for winning the Championship (+5 2nd, +2 3rd).{' '}
              <strong>Reg Season:</strong> pure 50/50 rating. <strong>Playoff Monster:</strong> 60% Reg + 40% Playoffs
              (Title + Playoff Scoring Z-Rating). <strong>Juggernaut:</strong> 100% Scoring Z-Rating vs league.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. WORST TEAMS (SAME SCALE)</span>
            <h4>Bottom of the Exact Same 0–100 Rating</h4>
            <p>
              No separate arbitrary formula—clicking <strong>Worst</strong> sorts the exact same{' '}
              <strong>50/50 Regular Season Rating</strong> from lowest to highest (<strong>50</strong> = average,{' '}
              <strong>~10–25</strong> = all-time disaster, <strong>~80–90</strong> = all-time juggernaut).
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
