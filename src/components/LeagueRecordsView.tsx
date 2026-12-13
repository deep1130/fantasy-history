import { Award, Crown, Flame, ShieldAlert, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import type { LeagueHistoryAnalysis } from '../historyEngine'

interface Props {
  analysis: LeagueHistoryAnalysis
}

const fmt = (n: number, d = 1) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

const fmtSigned = (n: number, d = 1) => `${n >= 0 ? '+' : ''}${fmt(n, d)}`

export function LeagueRecordsView({ analysis }: Props) {
  const { records } = analysis

  const cards = [
    records.greatestOverall && {
      tag: 'ALL-TIME GOAT',
      icon: <Crown size={14} />,
      tone: 'gold',
      title: `${records.greatestOverall.season} · ${records.greatestOverall.teamName}`,
      stat: `${fmt(records.greatestOverall.overallDominanceScore, 1)} / 100`,
      sub: `${records.greatestOverall.ownerName} · ${records.greatestOverall.actualWins}–${records.greatestOverall.actualLosses} · ${fmt(records.greatestOverall.expectedWinPct * 100, 1)}% xW · ${fmtSigned(records.greatestOverall.pfGapVsNext, 0)} pts vs #2`,
    },
    records.greatestRegSeason && {
      tag: 'GREATEST REGULAR SEASON',
      icon: <TrendingUp size={14} />,
      tone: 'accent',
      title: `${records.greatestRegSeason.season} · ${records.greatestRegSeason.teamName}`,
      stat: `${fmt(records.greatestRegSeason.regDominanceScore, 1)} / 100`,
      sub: `${records.greatestRegSeason.ownerName} · ${fmtSigned(records.greatestRegSeason.pfOverRest, 0)} pts (${fmtSigned(records.greatestRegSeason.pctOverRest, 1)}%) above rest of league`,
    },
    records.bestNonChampion && {
      tag: 'BEST TEAM WITHOUT A RING',
      icon: <ShieldAlert size={14} />,
      tone: 'neg',
      title: `${records.bestNonChampion.season} · ${records.bestNonChampion.teamName}`,
      stat: `Reg ${fmt(records.bestNonChampion.regDominanceScore, 1)}`,
      sub: `${records.bestNonChampion.ownerName} · ${fmt(records.bestNonChampion.expectedWinPct * 100, 1)}% xW · ${fmtSigned(records.bestNonChampion.pfGapVsNext, 0)} pts vs #2 — finished #${records.bestNonChampion.playoffFinish ?? 'Out'}`,
    },
    records.mostDominantPlayoffRun && {
      tag: 'MOST DOMINANT PLAYOFF RUN',
      icon: <Flame size={14} />,
      tone: 'pos',
      title: `${records.mostDominantPlayoffRun.season} · ${records.mostDominantPlayoffRun.teamName}`,
      stat: `+${fmt(records.mostDominantPlayoffRun.playoffAvgMov ?? 0, 1)} MOV`,
      sub: `${records.mostDominantPlayoffRun.ownerName} · ${fmt(records.mostDominantPlayoffRun.playoffPpg ?? 0, 1)} Playoff PPG across ${records.mostDominantPlayoffRun.playoffGames.length} games`,
    },
    records.highestXwTeam && {
      tag: 'HIGHEST SINGLE-SEASON xW%',
      icon: <Award size={14} />,
      tone: 'accent',
      title: `${records.highestXwTeam.season} · ${records.highestXwTeam.teamName}`,
      stat: `${fmt(records.highestXwTeam.expectedWinPct * 100, 1)}%`,
      sub: `${records.highestXwTeam.ownerName} · ${fmt(records.highestXwTeam.expectedWins, 1)}–${fmt(records.highestXwTeam.expectedLosses, 1)} expected (${records.highestXwTeam.actualWins}–${records.highestXwTeam.actualLosses} actual)`,
    },
    records.weakestChampion && {
      tag: 'BIGGEST CINDERELLA CHAMP',
      icon: <Sparkles size={14} />,
      tone: 'gold',
      title: `${records.weakestChampion.season} · ${records.weakestChampion.teamName}`,
      stat: `Reg ${fmt(records.weakestChampion.regDominanceScore, 1)}`,
      sub: `${records.weakestChampion.ownerName} · ${fmt(records.weakestChampion.expectedWinPct * 100, 1)}% xW · #${records.weakestChampion.pfRank} PF, still won the ring`,
    },
    records.highestWeekScore && {
      tag: 'HIGHEST SINGLE-WEEK SCORE',
      icon: <Zap size={14} />,
      tone: 'pos',
      title: `${records.highestWeekScore.season} W${records.highestWeekScore.week} · ${records.highestWeekScore.teamName}`,
      stat: `${fmt(records.highestWeekScore.points, 2)} pts`,
      sub: `${records.highestWeekScore.ownerName}${records.highestWeekScore.isPlayoffs ? ' (Playoffs)' : ''} · ${fmtSigned(records.highestWeekScore.pctVsWeekAvg, 0)}% vs wk avg${records.highestWeekScore.oppTeamName ? ` · vs ${records.highestWeekScore.oppTeamName}` : ''}`,
    },
    records.lowestWeekScore && {
      tag: 'LOWEST SINGLE-WEEK SCORE',
      icon: <TrendingDown size={14} />,
      tone: 'neg',
      title: `${records.lowestWeekScore.season} W${records.lowestWeekScore.week} · ${records.lowestWeekScore.teamName}`,
      stat: `${fmt(records.lowestWeekScore.points, 2)} pts`,
      sub: `${records.lowestWeekScore.ownerName}${records.lowestWeekScore.isPlayoffs ? ' (Playoffs)' : ''} · ${fmtSigned(records.lowestWeekScore.pctVsWeekAvg, 0)}% vs wk avg${records.lowestWeekScore.oppTeamName ? ` · vs ${records.lowestWeekScore.oppTeamName}` : ''}`,
    },
    records.biggestTitleBlowout && {
      tag: 'BIGGEST CHAMPIONSHIP BLOWOUT',
      icon: <Flame size={14} />,
      tone: 'gold',
      title: `${records.biggestTitleBlowout.season} · ${records.biggestTitleBlowout.winner}`,
      stat: `+${fmt(records.biggestTitleBlowout.margin, 1)} pts`,
      sub: `Won Final ${records.biggestTitleBlowout.score} over ${records.biggestTitleBlowout.loser}`,
    },
    records.closestTitleGame && {
      tag: 'CLOSEST CHAMPIONSHIP FINAL',
      icon: <Zap size={14} />,
      tone: 'accent',
      title: `${records.closestTitleGame.season} · ${records.closestTitleGame.winner}`,
      stat: `+${fmt(records.closestTitleGame.margin, 1)} pts`,
      sub: `Edged ${records.closestTitleGame.loser} ${records.closestTitleGame.score}`,
    },
    records.luckiestSeason && {
      tag: 'LUCKIEST REGULAR SEASON',
      icon: <Sparkles size={14} />,
      tone: 'pos',
      title: `${records.luckiestSeason.season} · ${records.luckiestSeason.teamName}`,
      stat: `${fmtSigned(records.luckiestSeason.luckDelta, 1)}W`,
      sub: `${records.luckiestSeason.ownerName} · ${records.luckiestSeason.actualWins} actual vs ${fmt(records.luckiestSeason.expectedWins, 1)} expected`,
    },
    records.unluckiestSeason && {
      tag: 'UNLUCKIEST REGULAR SEASON',
      icon: <ShieldAlert size={14} />,
      tone: 'neg',
      title: `${records.unluckiestSeason.season} · ${records.unluckiestSeason.teamName}`,
      stat: `${fmtSigned(records.unluckiestSeason.luckDelta, 1)}W`,
      sub: `${records.unluckiestSeason.ownerName} · ${records.unluckiestSeason.actualWins} actual vs ${fmt(records.unluckiestSeason.expectedWins, 1)} expected`,
    },
  ].filter((x): x is NonNullable<typeof x> => Boolean(x))

  return (
    <div className="records-grid">
      {cards.map((c) => (
        <div key={c.tag} className={`record-card tone-${c.tone}`}>
          <div className="record-card-top">
            <span className="record-tag">
              {c.icon} {c.tag}
            </span>
            <strong className="record-stat">{c.stat}</strong>
          </div>
          <h3 className="record-title">{c.title}</h3>
          <p className="record-sub">{c.sub}</p>
        </div>
      ))}
    </div>
  )
}
