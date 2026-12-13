import { useMemo, useState } from 'react'
import { ChevronDown, ShieldAlert, Swords, Trophy } from 'lucide-react'
import type { OwnerRivalryProfile } from '../rivalriesEngine'

interface Props {
  profiles: OwnerRivalryProfile[]
  initialOwnerKey?: string
  onOwnerChange?: (ownerKey: string) => void
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

export function RivalriesView({ profiles, initialOwnerKey, onOwnerChange }: Props) {
  const [selectedKey, setSelectedKey] = useState<string>(initialOwnerKey || '')

  const pickOwner = (key: string) => {
    setSelectedKey(key)
    onOwnerChange?.(key)
  }

  const effectiveKey = selectedKey || initialOwnerKey || ''

  const activeProfile = useMemo(() => {
    if (effectiveKey && profiles.some((p) => p.ownerKey === effectiveKey)) {
      return profiles.find((p) => p.ownerKey === effectiveKey) || null
    }
    return profiles[0] || null
  }, [profiles, effectiveKey])

  if (!activeProfile) {
    return (
      <div className="empty-state">
        <p>No head-to-head matchup history found.</p>
      </div>
    )
  }

  return (
    <div className="panel-stack">
      {/* Owner selector bar */}
      <div className="rivalry-inspector">
        <div className="rivalry-select-row">
          <div className="rivalry-owner-pick">
            {activeProfile.avatarUrl ? (
              <img src={activeProfile.avatarUrl} alt="" className="avatar" />
            ) : (
              <div className="avatar-fallback">{activeProfile.ownerName.charAt(0).toUpperCase()}</div>
            )}
            <div className="select-wrap">
              <select
                aria-label="Select owner to inspect head-to-head rivalries"
                className="rivalry-select"
                value={activeProfile.ownerKey}
                onChange={(e) => pickOwner(e.target.value)}
              >
                {profiles.map((p) => (
                  <option key={p.ownerKey} value={p.ownerKey}>
                    {p.ownerName} — {p.totalWins}-{p.totalLosses}
                    {p.totalTies > 0 ? `-${p.totalTies}` : ''} ({fmt(p.winPct * 100, 1)}%)
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="select-icon" />
            </div>
          </div>

          <div className="rivalry-pills">
            {profiles.slice(0, 12).map((p) => (
              <button
                key={p.ownerKey}
                type="button"
                className={`rivalry-pill ${p.ownerKey === activeProfile.ownerKey ? 'active' : ''}`}
                onClick={() => pickOwner(p.ownerKey)}
              >
                <span>{p.ownerName}</span>
                <strong>{p.totalWins}-{p.totalLosses}</strong>
              </button>
            ))}
          </div>
        </div>

        {/* 3 KPI highlights */}
        <div className="rivalry-kpi-row">
          <div className="rivalry-kpi">
            <span className="record-tag">
              <Swords size={12} /> ALL-TIME H2H RECORD
            </span>
            <strong>
              {activeProfile.totalWins}–{activeProfile.totalLosses}
              {activeProfile.totalTies > 0 ? `–${activeProfile.totalTies}` : ''}{' '}
              <span className="accent">({fmt(activeProfile.winPct * 100, 1)}%)</span>
            </strong>
            <span className="summary-note">{activeProfile.totalGames} total matchups (Reg + Playoffs)</span>
          </div>

          <div className="rivalry-kpi">
            <span className="record-tag">
              <Trophy size={12} className="pos" /> BIGGEST VICTIM (OWNED)
            </span>
            {activeProfile.biggestVictim ? (
              <>
                <strong>
                  {activeProfile.biggestVictim.oppName}{' '}
                  <span className="pos">
                    {activeProfile.biggestVictim.wins}–{activeProfile.biggestVictim.losses}
                  </span>
                </strong>
                <span className="summary-note">
                  {fmt(activeProfile.biggestVictim.winPct * 100, 1)}% win rate · {fmtSigned(activeProfile.biggestVictim.avgMargin, 1)} avg margin
                </span>
              </>
            ) : (
              <span className="summary-note">No winning rivalry yet</span>
            )}
          </div>

          <div className="rivalry-kpi">
            <span className="record-tag">
              <ShieldAlert size={12} className="neg" /> BIGGEST NEMESIS
            </span>
            {activeProfile.biggestNemesis ? (
              <>
                <strong>
                  {activeProfile.biggestNemesis.oppName}{' '}
                  <span className="neg">
                    {activeProfile.biggestNemesis.wins}–{activeProfile.biggestNemesis.losses}
                  </span>
                </strong>
                <span className="summary-note">
                  {fmt(activeProfile.biggestNemesis.winPct * 100, 1)}% win rate · {fmtSigned(activeProfile.biggestNemesis.avgMargin, 1)} avg margin
                </span>
              </>
            ) : (
              <span className="summary-note">No losing rivalry yet</span>
            )}
          </div>
        </div>
      </div>

      {/* Desktop H2H Table */}
      <div className="table-wrap desktop-only">
        <table className="data-table">
          <thead>
            <tr>
              <th>OPPONENT</th>
              <th className="num">ALL-TIME H2H</th>
              <th className="num">WIN %</th>
              <th className="num">PLAYOFF H2H</th>
              <th className="num">AVG MARGIN</th>
              <th className="num">PTS FOR / AGAINST</th>
              <th className="num">LAST MET</th>
            </tr>
          </thead>
          <tbody>
            {activeProfile.opponents.map((opp) => {
              const net = opp.wins - opp.losses
              return (
                <tr key={opp.oppKey}>
                  <td>
                    <div className="team-cell">
                      {opp.oppAvatar ? (
                        <img src={opp.oppAvatar} alt="" className="avatar" />
                      ) : (
                        <div className="avatar-fallback">{opp.oppName.charAt(0).toUpperCase()}</div>
                      )}
                      <strong>{opp.oppName}</strong>
                    </div>
                  </td>
                  <td className="num mono">
                    <strong className={net > 0 ? 'pos' : net < 0 ? 'neg' : ''}>
                      {opp.wins}–{opp.losses}
                      {opp.ties > 0 ? `–${opp.ties}` : ''}
                    </strong>
                    <span className="sub-note">{opp.games} games</span>
                  </td>
                  <td className="num mono">
                    <strong>{fmt(opp.winPct * 100, 1)}%</strong>
                  </td>
                  <td className="num mono">
                    {opp.playoffWins + opp.playoffLosses > 0 ? (
                      <span className={`pill ${opp.playoffWins > opp.playoffLosses ? 'pending' : 'neutral'}`}>
                        {opp.playoffWins}–{opp.playoffLosses} PO
                      </span>
                    ) : (
                      <span className="muted-text">--</span>
                    )}
                  </td>
                  <td className="num mono">
                    <strong className={opp.avgMargin >= 0 ? 'pos' : 'neg'}>
                      {fmtSigned(opp.avgMargin, 1)}
                    </strong>
                  </td>
                  <td className="num mono">
                    <strong>{fmt(opp.pointsFor, 0)}</strong>{' '}
                    <span className="muted-text">/ {fmt(opp.pointsAgainst, 0)}</span>
                  </td>
                  <td className="num mono">
                    <span className="year-tag">{opp.lastSeason}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile H2H Cards */}
      <div className="mobile-only mobile-card-list">
        {activeProfile.opponents.map((opp) => {
          const net = opp.wins - opp.losses
          return (
            <div key={opp.oppKey} className="m-card">
              <div className="m-card-top">
                <div className="m-card-identity">
                  {opp.oppAvatar ? (
                    <img src={opp.oppAvatar} alt="" className="avatar" />
                  ) : (
                    <div className="avatar-fallback">{opp.oppName.charAt(0).toUpperCase()}</div>
                  )}
                  <div className="m-card-names">
                    <strong>vs {opp.oppName}</strong>
                    <span>{opp.games} games · Last {opp.lastSeason}</span>
                  </div>
                </div>
                <strong className={`score-badge ${net > 0 ? 'great' : net < 0 ? 'bad' : ''}`}>
                  {opp.wins}–{opp.losses}
                </strong>
              </div>
              <div className="m-card-metrics-grid">
                <div className="m-metric-cell">
                  <span className="m-metric-label">WIN %</span>
                  <strong className="m-metric-val">{fmt(opp.winPct * 100, 1)}%</strong>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">AVG MARGIN</span>
                  <strong className={`m-metric-val ${opp.avgMargin >= 0 ? 'pos' : 'neg'}`}>
                    {fmtSigned(opp.avgMargin, 1)}
                  </strong>
                </div>
                <div className="m-metric-cell">
                  <span className="m-metric-label">PLAYOFFS</span>
                  <strong className="m-metric-val">
                    {opp.playoffWins + opp.playoffLosses > 0 ? `${opp.playoffWins}-${opp.playoffLosses}` : '--'}
                  </strong>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
