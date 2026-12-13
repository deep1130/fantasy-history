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
            <h3>How Greatest Team &amp; Regular Season Dominance are calculated</h3>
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
            <span className="method-tag">2. GAP vs #2 &amp; REST OF LEAGUE</span>
            <h4>Normalized Across League Sizes &amp; Eras</h4>
            <p>
              To compare 12-team and 14-team seasons fairly, every team is graded on how far they separated from their
              own league: <strong>PF % above the rest of the league average</strong>, <strong>PPG gap over #2</strong>,
              and <strong>xW% gap over #2</strong>.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">3. REGULAR SEASON DOMINANCE (/100)</span>
            <h4>Pure 14-Week Body of Work</h4>
            <p>
              Weighted <strong>32.5% xW%</strong> + <strong>20.0% xW% Gap vs #2</strong> +{' '}
              <strong>25.0% PF % over Rest of League</strong> + <strong>22.5% PPG Gap vs #2</strong>. Teams that finish
              <strong> #1 in both Points For and Expected Wins</strong> earn full separation credit, with zero schedule
              luck or playoff variance.
            </p>
          </div>
          <div className="method-card">
            <span className="method-tag">4. OVERALL DOMINANCE (/100)</span>
            <h4>80% Regular Season + 20% "Just Win" Playoffs</h4>
            <p>
              Combines <strong>80% Regular Season Dominance</strong> with <strong>20 pts for Playoffs</strong>: winning
              the championship earns <strong>18 pts</strong> (2nd = 5, 3rd = 2), plus up to a <strong>2-pt</strong>{' '}
              tiebreaker for average playoff margin of victory.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
