import {
  computeSmoothMedianXw,
  resolveOwnerId,
  resolveSeasonBracket,
  scoreMatchup,
} from './bracketUtils'
import type { LeagueHistoryData, RawSeasonPayload, SleeperUser } from './sleeperHistory'

export interface PlayoffGameLog {
  round: number
  week: number
  weeksCount: number
  points: number
  oppPoints: number
  oppTeamName: string
  won: boolean
  margin: number
  isTitlePath: boolean
  placementMatch: number | null
}

export interface WeeklyTeamLog {
  week: number
  pts: number
  weekAvg: number
  wonH2h: boolean | null
  beatMedian: boolean | null
}

export interface SeasonTeamRecord {
  season: string
  leagueId: string
  leagueStatus: string
  nTeams: number
  hasMedian: boolean
  regWeeksPlayed: number
  rosterId: number
  ownerKey: string
  ownerName: string
  teamName: string
  avatarUrl: string | null

  // Official record
  actualWins: number
  actualLosses: number
  actualTies: number
  actualWinPct: number
  h2hWins: number
  h2hLosses: number
  medianWins: number
  medianLosses: number

  // Expected wins (50% H2H All-Play + 50% Median when median enabled)
  expectedWins: number
  expectedLosses: number
  expectedWinPct: number
  luckDelta: number

  // Scoring & separation
  pointsFor: number
  pointsAgainst: number
  ppg: number
  scoreStdDev: number
  lowestWeek: number
  highestWeek: number
  top3Weeks: number
  bottom3Weeks: number
  weeklyLog: WeeklyTeamLog[]
  pfRank: number
  xwRank: number
  pfGapVsNext: number // + for #1 vs #2, - for others vs #1
  ppgGapVsNext: number
  xwGapVsNext: number // percentage points (e.g. +20.1)
  pfOverRest: number
  pctOverRest: number // % above average of all other teams

  // Playoffs
  playoffFinish: number | null // 1 = Champ, 2 = 2nd, etc., null = missed or pending
  hadFirstRoundBye: boolean
  isChampion: boolean
  isPendingPlayoffs: boolean
  playoffGames: PlayoffGameLog[]
  playoffPpg: number | null
  playoffAvgMov: number | null

  // Formula Preset Scores (/100) & Breakdown Components
  scoringRating: number
  baseRegScore: number
  contenderGapAdj: number
  balancedFinishPts: number
  pmFinishPts: number
  pmPerfPts: number
  regDominanceScore: number // 0..100 pure regular season (xW + Trimmed-Mean PPG + capped contender gap)
  overallDominanceScore: number // 0..100 Balanced (80% Reg + Smoothed Podium)
  playoffMonsterScore: number // 0..100 Playoff Monster (30% Reg + 70% Playoffs: Podium + PO PPG + PO MOV)
  juggernautScore: number // 0..100 Pure Scoring Juggernaut (100% Trimmed-Mean PPG)
  worstTeamScore: number // 0..100 Hall of Shame (lower = worse season)
  projectedOverallIfChamp: number | null // for in-progress season
}

export interface SeasonSummary {
  season: string
  leagueId: string
  leagueName: string
  status: string
  nTeams: number
  hasMedian: boolean
  regularSeasonWeeks: number
  regWeeksPlayed: number
  avgPpg: number
  champion: SeasonTeamRecord | null
  runnerUp: SeasonTeamRecord | null
  championshipGame: PlayoffGameLog | null
  regSeasonKing: SeasonTeamRecord | null
  teams: SeasonTeamRecord[]
}

export interface OwnerCareerSummary {
  ownerKey: string
  ownerName: string
  avatarUrl: string | null
  seasonsPlayed: number
  championships: number
  finalsAppearances: number
  top3Finishes: number
  regSeasonTitles: number // #1 in Reg Dominance Score
  totalWins: number
  totalLosses: number
  totalTies: number
  winPct: number
  totalExpectedWins: number
  totalExpectedGames: number
  expectedWinPct: number
  totalLuckDelta: number
  totalPointsFor: number
  careerPpg: number
  playoffWins: number
  playoffLosses: number
  playoffPpg: number | null
  playoffClutchDelta: number | null // playoffPpg - careerPpg
  avgRegScore: number
  bestTeam: SeasonTeamRecord
  teams: SeasonTeamRecord[]
}

export interface WeeklyScoreRecord {
  season: string
  week: number
  isPlayoffs: boolean
  teamName: string
  ownerName: string
  points: number
  pctVsWeekAvg: number
  oppTeamName: string | null
  oppPoints: number | null
}

export interface LeagueRecords {
  greatestOverall: SeasonTeamRecord | null
  greatestRegSeason: SeasonTeamRecord | null
  bestNonChampion: SeasonTeamRecord | null
  weakestChampion: SeasonTeamRecord | null
  highestXwTeam: SeasonTeamRecord | null
  luckiestSeason: SeasonTeamRecord | null
  unluckiestSeason: SeasonTeamRecord | null
  highestWeekScore: WeeklyScoreRecord | null
  lowestWeekScore: WeeklyScoreRecord | null
  biggestTitleBlowout: { season: string; winner: string; loser: string; score: string; margin: number } | null
  closestTitleGame: { season: string; winner: string; loser: string; score: string; margin: number } | null
  mostDominantPlayoffRun: SeasonTeamRecord | null
}

export interface LeagueHistoryAnalysis {
  leagueName: string
  latestLeagueId: string
  seasonSpan: string
  seasonsCount: number
  totalTeamSeasons: number
  seasons: SeasonSummary[]
  allTeams: SeasonTeamRecord[]
  careers: OwnerCareerSummary[]
  records: LeagueRecords
}

function getAvatarUrl(user?: SleeperUser): string | null {
  if (!user) return null
  if (user.metadata?.avatar) return user.metadata.avatar
  if (user.avatar) return `https://sleepercdn.com/avatars/thumbs/${user.avatar}`
  return null
}

function analyzeSeason(
  raw: RawSeasonPayload,
  weeklyExtremes: { highest: WeeklyScoreRecord | null; lowest: WeeklyScoreRecord | null },
  includeLiveWeek: boolean,
): SeasonSummary {
  const { league, rosters, users, weeks, regularSeasonWeeks, liveWeek, hasMedian } = raw
  const userMap = new Map(users.map((u) => [u.user_id, u]))

  const regWeeks = Object.keys(weeks)
    .map(Number)
    .filter((w) => {
      if (w < 1 || w > regularSeasonWeeks) return false
      if (!includeLiveWeek && liveWeek != null && w === liveWeek) return false
      const isLiveProj = includeLiveWeek && liveWeek != null && w === liveWeek
      return (weeks[w] || []).some((m) => scoreMatchup(m, isLiveProj) > 0)
    })
    .sort((a, b) => a - b)

  const nameOfRoster = new Map<number, string>()
  const accMap = new Map<
    number,
    {
      rosterId: number
      ownerKey: string
      ownerName: string
      teamName: string
      avatarUrl: string | null
      regGames: number
      pf: number
      pa: number
      h2hW: number
      h2hL: number
      h2hT: number
      medW: number
      medL: number
      xWins: number
      xGames: number
      weeklyPts: number[]
      weeklyLog: WeeklyTeamLog[]
      top3Weeks: number
      bottom3Weeks: number
      poGames: PlayoffGameLog[]
      poFinish: number | null
    }
  >()

  for (const r of rosters) {
    const resolvedOwner = resolveOwnerId(r)
    const u = resolvedOwner ? userMap.get(resolvedOwner) : undefined
    const ownerName = u?.display_name?.trim() || `Owner ${r.roster_id}`
    const teamName = u?.metadata?.team_name?.trim() || ownerName
    const ownerKey = resolvedOwner || `name:${ownerName.toLowerCase()}`
    nameOfRoster.set(r.roster_id, teamName)
    accMap.set(r.roster_id, {
      rosterId: r.roster_id,
      ownerKey,
      ownerName,
      teamName,
      avatarUrl: getAvatarUrl(u),
      regGames: 0,
      pf: 0,
      pa: 0,
      h2hW: 0,
      h2hL: 0,
      h2hT: 0,
      medW: 0,
      medL: 0,
      xWins: 0,
      xGames: 0,
      weeklyPts: [],
      weeklyLog: [],
      top3Weeks: 0,
      bottom3Weeks: 0,
      poGames: [],
      poFinish: null,
    })
  }

  for (const w of regWeeks) {
    const ms = weeks[w] || []
    const isLiveProj = includeLiveWeek && liveWeek != null && w === liveWeek
    const scored = ms.map((m) => ({
      rosterId: m.roster_id,
      matchupId: m.matchup_id,
      pts: scoreMatchup(m, isLiveProj),
    }))
    const sorted = [...scored].sort((a, b) => b.pts - a.pts)
    const n = scored.length
    const activePts = scored.filter((s) => s.pts > 0)
    const weekAvg =
      activePts.length > 0 ? activePts.reduce((sum, s) => sum + s.pts, 0) / activePts.length : 0
    const medCut = Math.floor(n / 2)
    const topCut = sorted[medCut - 1]?.pts ?? 0
    const botCut = sorted[medCut]?.pts ?? 0
    const top3Cut = sorted[Math.min(2, sorted.length - 1)]?.pts ?? Infinity
    const bot3Cut = sorted[Math.max(0, sorted.length - 3)]?.pts ?? -Infinity

    const actualMedWins = scored.map((item) => {
      if (!hasMedian || n < 2) return 0
      if (item.pts > botCut) return 1
      if (item.pts < topCut) return 0
      return 0.5
    })
    const medTargetSum = actualMedWins.reduce<number>((sum, v) => sum + v, 0)
    const smoothMedXw =
      hasMedian && n >= 2
        ? computeSmoothMedianXw(
            scored.map((s) => s.pts),
            medTargetSum,
          )
        : []

    for (let idx = 0; idx < scored.length; idx++) {
      const item = scored[idx]
      const acc = accMap.get(item.rosterId)
      if (!acc) continue
      acc.regGames += 1
      acc.pf += item.pts
      acc.weeklyPts.push(item.pts)
      if (item.pts >= top3Cut && item.pts > 0) acc.top3Weeks += 1
      if (item.pts <= bot3Cut && n >= 4) acc.bottom3Weeks += 1

      const opp =
        item.matchupId != null
          ? scored.find((o) => o.matchupId === item.matchupId && o.rosterId !== item.rosterId)
          : undefined
      let wonH2h: boolean | null = null
      if (opp) {
        acc.pa += opp.pts
        if (item.pts > opp.pts) {
          acc.h2hW += 1
          wonH2h = true
        } else if (item.pts < opp.pts) {
          acc.h2hL += 1
          wonH2h = false
        } else {
          acc.h2hT += 1
        }
      }
      const beatMedian: boolean | null =
        hasMedian && n >= 2
          ? actualMedWins[idx] > 0.5
            ? true
            : actualMedWins[idx] < 0.5
              ? false
              : null
          : null
      acc.weeklyLog.push({ week: w, pts: item.pts, weekAvg, wonH2h, beatMedian })

      if (item.pts > 0 && !isLiveProj) {
        const rec: WeeklyScoreRecord = {
          season: league.season,
          week: w,
          isPlayoffs: false,
          teamName: acc.teamName,
          ownerName: acc.ownerName,
          points: item.pts,
          pctVsWeekAvg: weekAvg > 0 ? (item.pts / weekAvg - 1) * 100 : 0,
          oppTeamName: opp ? (nameOfRoster.get(opp.rosterId) ?? null) : null,
          oppPoints: opp ? opp.pts : null,
        }
        if (!weeklyExtremes.highest || item.pts > weeklyExtremes.highest.points) {
          weeklyExtremes.highest = rec
        }
        if (!weeklyExtremes.lowest || item.pts < weeklyExtremes.lowest.points) {
          weeklyExtremes.lowest = rec
        }
      }

      let beaten = 0
      let tied = 0
      for (const o of scored) {
        if (o.rosterId === item.rosterId) continue
        if (item.pts > o.pts) beaten += 1
        else if (item.pts === o.pts) tied += 1
      }
      const h2hXW = (beaten + 0.5 * tied) / Math.max(1, n - 1)

      if (hasMedian && n >= 2) {
        const medActual = actualMedWins[idx]
        acc.medW += medActual
        acc.medL += 1 - medActual
        acc.xWins += h2hXW + smoothMedXw[idx]
        acc.xGames += 2
      } else {
        acc.xWins += h2hXW
        acc.xGames += 1
      }
    }
  }

  // Playoff bracket parsing (supports 6/8-team title-path tracing, byes & 2-week rounds)
  const resolvedBracket = resolveSeasonBracket(raw, includeLiveWeek)
  for (const [rId, finish] of resolvedBracket.poFinishes.entries()) {
    if (accMap.has(rId)) accMap.get(rId)!.poFinish = finish
  }
  const projectedChampWinner = resolvedBracket.projectedChampWinner

  for (const bg of resolvedBracket.games) {
    const a1 = accMap.get(bg.t1)
    const a2 = accMap.get(bg.t2)
    if (!a1 || !a2) continue

    a1.poGames.push({
      round: bg.round,
      week: bg.week,
      weeksCount: bg.weeks.length,
      points: bg.p1,
      oppPoints: bg.p2,
      oppTeamName: a2.teamName,
      won: bg.t1Won,
      margin: bg.p1 - bg.p2,
      isTitlePath: bg.isTitlePath,
      placementMatch: bg.placementMatch,
    })
    a2.poGames.push({
      round: bg.round,
      week: bg.week,
      weeksCount: bg.weeks.length,
      points: bg.p2,
      oppPoints: bg.p1,
      oppTeamName: a1.teamName,
      won: bg.t2Won,
      margin: bg.p2 - bg.p1,
      isTitlePath: bg.isTitlePath,
      placementMatch: bg.placementMatch,
    })

    // Check individual title-path playoff weeks symmetrically for highest AND lowest single-week scores
    if (bg.isTitlePath && !bg.isLiveProj) {
      for (const wk of bg.weeks) {
        if (liveWeek != null && wk === liveWeek) continue
        const ms = weeks[wk] || []
        const active = ms.map((m) => scoreMatchup(m, false)).filter((p) => p > 0)
        const wkAvg = active.length > 0 ? active.reduce((s, p) => s + p, 0) / active.length : 0
        const m1 = ms.find((x) => x.roster_id === bg.t1)
        const m2 = ms.find((x) => x.roster_id === bg.t2)
        const w1 = m1 ? scoreMatchup(m1, false) : 0
        const w2 = m2 ? scoreMatchup(m2, false) : 0
        const candidates: Array<{ team: typeof a1; opp: typeof a2; pts: number; oppPts: number }> = [
          { team: a1, opp: a2, pts: w1, oppPts: w2 },
          { team: a2, opp: a1, pts: w2, oppPts: w1 },
        ]
        for (const c of candidates) {
          if (c.pts <= 0) continue
          const rec: WeeklyScoreRecord = {
            season: league.season,
            week: wk,
            isPlayoffs: true,
            teamName: c.team.teamName,
            ownerName: c.team.ownerName,
            points: c.pts,
            pctVsWeekAvg: wkAvg > 0 ? (c.pts / wkAvg - 1) * 100 : 0,
            oppTeamName: c.opp.teamName,
            oppPoints: c.oppPts,
          }
          if (!weeklyExtremes.highest || c.pts > weeklyExtremes.highest.points) {
            weeklyExtremes.highest = rec
          }
          if (!weeklyExtremes.lowest || c.pts < weeklyExtremes.lowest.points) {
            weeklyExtremes.lowest = rec
          }
        }
      }
    }
  }

  const baseArr = [...accMap.values()].map((acc) => {
    const ppg = acc.regGames > 0 ? acc.pf / acc.regGames : 0
    const xwPct = acc.xGames > 0 ? acc.xWins / acc.xGames : 0.5
    const actualWins = acc.h2hW + acc.medW
    const actualLosses = acc.h2hL + acc.medL
    const luckDelta = actualWins + 0.5 * acc.h2hT - acc.xWins
    return { ...acc, ppg, xwPct, actualWins, actualLosses, luckDelta }
  })

  const avgPpg = baseArr.length > 0 ? baseArr.reduce((s, t) => s + t.ppg, 0) / baseArr.length : 0
  const sortedPpgs = baseArr.map((t) => t.ppg).sort((a, b) => a - b)
  const trimCount = sortedPpgs.length >= 8 ? 2 : sortedPpgs.length >= 5 ? 1 : 0
  const trimmedSlice = sortedPpgs.slice(trimCount, sortedPpgs.length - trimCount)
  const baselinePpg =
    trimmedSlice.length > 0
      ? trimmedSlice.reduce((s, p) => s + p, 0) / trimmedSlice.length
      : avgPpg

  const baseWithStrength = baseArr.map((st) => {
    const xwRating = Math.max(0, Math.min(100, st.xwPct * 100))

    // Outlier-proof scoring rating vs trimmed-mean season baseline (zero tanker contamination)
    const relPpg = baselinePpg > 0 ? st.ppg / baselinePpg - 1 : 0
    const scoringRating = 50 + 50 * Math.tanh(relPpg / 0.22)
    const baseReg = 0.5 * xwRating + 0.5 * scoringRating

    // Self-contained futility floor (outlier-proof trimmed mean + actual W-L for Worst Teams)
    const totalGames = st.actualWins + st.actualLosses + st.h2hT
    const actualWinPct = totalGames > 0 ? (st.actualWins + 0.5 * st.h2hT) / totalGames : 0.5
    const winRating = Math.max(0, Math.min(100, actualWinPct * 100))
    const worstFloor = 0.4 * xwRating + 0.35 * scoringRating + 0.25 * winRating

    return { ...st, actualWinPct, xwRating, scoringRating, baseReg, worstFloor }
  })

  const byPpg = [...baseWithStrength].sort((a, b) => b.ppg - a.ppg)
  const byXw = [...baseWithStrength].sort((a, b) => b.xwPct - a.xwPct)
  const byBaseDesc = [...baseWithStrength].sort((a, b) => b.baseReg - a.baseReg)
  const hasFinalWinner = resolvedBracket.poFinishes.size > 0 && [...resolvedBracket.poFinishes.values()].includes(1)
  const isPendingPlayoffs = league.status !== 'complete' && !hasFinalWinner && projectedChampWinner == null

  const teams: SeasonTeamRecord[] = baseWithStrength.map((st) => {
    const others = baseWithStrength.filter((o) => o.rosterId !== st.rosterId)
    const restAvgPpg = others.length > 0 ? others.reduce((s, o) => s + o.ppg, 0) / others.length : avgPpg
    const restAvgPf = others.length > 0 ? others.reduce((s, o) => s + o.pf, 0) / others.length : st.pf
    const pfOverRest = st.pf - restAvgPf
    const pctOverRest = restAvgPpg > 0 ? (st.ppg / restAvgPpg - 1) * 100 : 0

    const pfRank = byPpg.findIndex((o) => o.rosterId === st.rosterId) + 1
    const xwRank = byXw.findIndex((o) => o.rosterId === st.rosterId) + 1
    const refPpg = pfRank === 1 ? (byPpg[1]?.ppg ?? st.ppg) : (byPpg[0]?.ppg ?? st.ppg)
    const refPf = pfRank === 1 ? (byPpg[1]?.pf ?? st.pf) : (byPpg[0]?.pf ?? st.pf)
    const refXw = xwRank === 1 ? (byXw[1]?.xwPct ?? st.xwPct) : (byXw[0]?.xwPct ?? st.xwPct)

    const ppgGapVsNext = st.ppg - refPpg
    const pfGapVsNext = st.pf - refPf
    const xwGapVsNext = (st.xwPct - refXw) * 100

    const titleGames = st.poGames.filter((g) => g.isTitlePath).sort((a, b) => a.round - b.round)
    const titleWins = titleGames.filter((g) => g.won).length
    const hadFirstRoundBye = resolvedBracket.byeRosters.has(st.rosterId)
    const totalPoWeeks = titleGames.reduce((s, g) => s + Math.max(1, g.weeksCount), 0)
    const playoffPpg =
      totalPoWeeks > 0 ? titleGames.reduce((s, g) => s + g.points, 0) / totalPoWeeks : null
    const playoffAvgMov =
      titleGames.length > 0 ? titleGames.reduce((s, g) => s + g.margin, 0) / titleGames.length : null

    // Weekly consistency & extremes
    const variance =
      st.weeklyPts.length > 1
        ? st.weeklyPts.reduce((sum, p) => sum + (p - st.ppg) ** 2, 0) / st.weeklyPts.length
        : 0
    const scoreStdDev = Number(Math.sqrt(variance).toFixed(1))
    const lowestWeek = st.weeklyPts.length > 0 ? Math.min(...st.weeklyPts) : 0
    const highestWeek = st.weeklyPts.length > 0 ? Math.max(...st.weeklyPts) : 0

    // 1. Regular Season Rating (0–100):
    // Schedule-free Base (50% xW% + 50% Trimmed-Mean PPG Rating), calibrated against the best other contender in that season.
    // Smoothly caps negative contender gap at -10 pts (exact -0.5 slope near contenders, zero 0.0 clamping wall at bottom).
    const bestOtherBase =
      byBaseDesc[0]?.rosterId === st.rosterId
        ? (byBaseDesc[1]?.baseReg ?? st.baseReg)
        : (byBaseDesc[0]?.baseReg ?? st.baseReg)
    const topGap = st.baseReg - bestOtherBase
    const rawGapAdj = topGap >= 0 ? 0.75 * topGap : -10 * Math.tanh(Math.abs(topGap) / 20)
    const contenderGapAdj = Number(rawGapAdj.toFixed(1))
    const regDominanceScore = Number(
      Math.max(0, Math.min(100, st.baseReg + rawGapAdj)).toFixed(1),
    )

    // 2. Balanced Overall (0–100) — 80% Regular Season + Smoothed Podium Bonus (+20 Champ, +11 Runner-Up, +6 3rd, +3 4th)
    const finishPts =
      st.poFinish === 1 ? 20 : st.poFinish === 2 ? 11 : st.poFinish === 3 ? 6 : st.poFinish === 4 ? 3 : 0
    const overallDominanceScore = Number((regDominanceScore * 0.8 + finishPts).toFixed(1))
    const projectedOverallIfChamp = isPendingPlayoffs
      ? Number((regDominanceScore * 0.8 + 20).toFixed(1))
      : null

    // 3. Playoff Monster (0–100) — 30% Reg + 70% Playoffs (Podium 30 + PO Scoring 25 + PO MOV 15, crediting R1 Byes)
    const pmFinish =
      st.poFinish === 1 ? 30 : st.poFinish === 2 ? 16 : st.poFinish === 3 ? 8 : st.poFinish === 4 ? 4 : 0
    const effectiveAdvancements = titleWins + (hadFirstRoundBye ? 1 : 0)
    const poSampleWeight = effectiveAdvancements >= 2 ? 1 : effectiveAdvancements === 1 ? 0.7 : 0.35
    const poRelPpg = playoffPpg != null && baselinePpg > 0 ? playoffPpg / baselinePpg - 1 : 0
    const poRelMov = playoffAvgMov != null && baselinePpg > 0 ? playoffAvgMov / baselinePpg : 0
    const poScoringPts = (0.5 + 0.5 * Math.tanh(poRelPpg / 0.35)) * 25
    const poMovPts = (0.5 + 0.5 * Math.tanh(poRelMov / 0.35)) * 15
    const pmPerf = titleGames.length > 0 ? (poScoringPts + poMovPts) * poSampleWeight : 0
    const playoffMonsterScore = Number(
      Math.max(0, Math.min(100, regDominanceScore * 0.3 + pmFinish + pmPerf)).toFixed(1),
    )

    // 4. Pure Scoring Juggernaut (0–100) — 100% Trimmed-Mean PPG Rating vs league
    const juggernautScore = Number(st.scoringRating.toFixed(1))

    // 5. Worst Team Rating (0–100, lower = worse) — self-contained floor (40% xW% + 35% PPG vs Trimmed Mean + 25% Actual W%)
    const worstTeamScore = Number(st.worstFloor.toFixed(1))

    return {
      season: league.season,
      leagueId: league.league_id,
      leagueStatus: league.status,
      nTeams: rosters.length,
      hasMedian,
      regWeeksPlayed: st.regGames,
      rosterId: st.rosterId,
      ownerKey: st.ownerKey,
      ownerName: st.ownerName,
      teamName: st.teamName,
      avatarUrl: st.avatarUrl,
      actualWins: st.actualWins,
      actualLosses: st.actualLosses,
      actualTies: st.h2hT,
      actualWinPct: st.actualWinPct,
      h2hWins: st.h2hW,
      h2hLosses: st.h2hL,
      medianWins: st.medW,
      medianLosses: st.medL,
      expectedWins: st.xWins,
      expectedLosses: Math.max(0, st.xGames - st.xWins),
      expectedWinPct: st.xwPct,
      luckDelta: st.luckDelta,
      pointsFor: st.pf,
      pointsAgainst: st.pa,
      ppg: st.ppg,
      scoreStdDev,
      lowestWeek,
      highestWeek,
      top3Weeks: st.top3Weeks,
      bottom3Weeks: st.bottom3Weeks,
      weeklyLog: st.weeklyLog,
      pfRank,
      xwRank,
      pfGapVsNext,
      ppgGapVsNext,
      xwGapVsNext,
      pfOverRest,
      pctOverRest,
      playoffFinish: st.poFinish,
      hadFirstRoundBye,
      isChampion: st.poFinish === 1,
      isPendingPlayoffs,
      playoffGames: titleGames,
      playoffPpg,
      playoffAvgMov,
      scoringRating: Number(st.scoringRating.toFixed(1)),
      baseRegScore: Number(st.baseReg.toFixed(1)),
      contenderGapAdj,
      balancedFinishPts: finishPts,
      pmFinishPts: pmFinish,
      pmPerfPts: Number(pmPerf.toFixed(1)),
      regDominanceScore,
      overallDominanceScore,
      playoffMonsterScore,
      juggernautScore,
      worstTeamScore,
      projectedOverallIfChamp,
    }
  })

  teams.sort((a, b) => b.overallDominanceScore - a.overallDominanceScore || b.regDominanceScore - a.regDominanceScore)
  const champion = teams.find((t) => t.isChampion) || null
  const runnerUp = teams.find((t) => t.playoffFinish === 2) || null
  const championshipGame = champion?.playoffGames.find((g) => g.placementMatch === 1) || null
  const regSeasonKing = [...teams].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] || null

  return {
    season: league.season,
    leagueId: league.league_id,
    leagueName: league.name,
    status: league.status,
    nTeams: rosters.length,
    hasMedian,
    regularSeasonWeeks,
    regWeeksPlayed: regWeeks.length,
    avgPpg,
    champion,
    runnerUp,
    championshipGame,
    regSeasonKing,
    teams,
  }
}

export function analyzeLeagueHistory(
  data: LeagueHistoryData,
  includeLiveWeek = false,
): LeagueHistoryAnalysis {
  const weeklyExtremes: { highest: WeeklyScoreRecord | null; lowest: WeeklyScoreRecord | null } = {
    highest: null,
    lowest: null,
  }

  const seasons = data.seasons
    .map((s) => analyzeSeason(s, weeklyExtremes, includeLiveWeek))
    .sort((a, b) => Number(b.season) - Number(a.season))

  const allTeams = seasons.flatMap((s) => s.teams)

  // Career aggregation by ownerKey
  const careerMap = new Map<string, SeasonTeamRecord[]>()
  for (const t of allTeams) {
    const list = careerMap.get(t.ownerKey) || []
    list.push(t)
    careerMap.set(t.ownerKey, list)
  }

  const regKingsBySeason = new Set(
    seasons.map((s) => (s.regSeasonKing ? `${s.season}:${s.regSeasonKing.rosterId}` : '')),
  )

  const careers: OwnerCareerSummary[] = [...careerMap.entries()].map(([ownerKey, list]) => {
    const sortedRecent = [...list].sort((a, b) => Number(b.season) - Number(a.season))
    const latest = sortedRecent[0]
    const bestTeam = [...list].sort(
      (a, b) => b.overallDominanceScore - a.overallDominanceScore || b.regDominanceScore - a.regDominanceScore,
    )[0]

    const totalWins = list.reduce((s, t) => s + t.actualWins, 0)
    const totalLosses = list.reduce((s, t) => s + t.actualLosses, 0)
    const totalTies = list.reduce((s, t) => s + t.actualTies, 0)
    const totalGames = totalWins + totalLosses + totalTies
    const totalExpectedWins = list.reduce((s, t) => s + t.expectedWins, 0)
    const totalExpectedGames = list.reduce((s, t) => s + t.expectedWins + t.expectedLosses, 0)
    const totalPointsFor = list.reduce((s, t) => s + t.pointsFor, 0)
    const totalRegWeeks = list.reduce((s, t) => s + t.regWeeksPlayed, 0)
    const careerPpg = totalRegWeeks > 0 ? totalPointsFor / totalRegWeeks : 0

    const allPoGames = list.flatMap((t) =>
      t.playoffGames.map((g) => ({ game: g, seasonRegPpg: t.ppg })),
    )
    const playoffWins = allPoGames.filter((x) => x.game.won).length
    const playoffLosses = allPoGames.filter((x) => !x.game.won).length
    const totalCareerPoWeeks = allPoGames.reduce((s, x) => s + Math.max(1, x.game.weeksCount), 0)
    const playoffPpg =
      totalCareerPoWeeks > 0
        ? allPoGames.reduce((s, x) => s + x.game.points, 0) / totalCareerPoWeeks
        : null
    // Era-normalized Playoff Clutch Δ: compares each playoff week against that team's own regular-season PPG in that season
    const playoffClutchDelta =
      totalCareerPoWeeks > 0
        ? Number(
            (
              allPoGames.reduce(
                (s, x) => s + (x.game.points - x.seasonRegPpg * Math.max(1, x.game.weeksCount)),
                0,
              ) / totalCareerPoWeeks
            ).toFixed(1),
          )
        : null

    return {
      ownerKey,
      ownerName: latest.ownerName,
      avatarUrl: sortedRecent.find((t) => t.avatarUrl)?.avatarUrl ?? null,
      seasonsPlayed: list.length,
      championships: list.filter((t) => t.isChampion).length,
      finalsAppearances: list.filter((t) => t.playoffFinish === 1 || t.playoffFinish === 2).length,
      top3Finishes: list.filter((t) => t.playoffFinish != null && t.playoffFinish <= 3).length,
      regSeasonTitles: list.filter((t) => regKingsBySeason.has(`${t.season}:${t.rosterId}`)).length,
      totalWins,
      totalLosses,
      totalTies,
      winPct: totalGames > 0 ? (totalWins + 0.5 * totalTies) / totalGames : 0,
      totalExpectedWins,
      totalExpectedGames,
      expectedWinPct: totalExpectedGames > 0 ? totalExpectedWins / totalExpectedGames : 0,
      totalLuckDelta: list.reduce((s, t) => s + t.luckDelta, 0),
      totalPointsFor,
      careerPpg,
      playoffWins,
      playoffLosses,
      playoffPpg,
      playoffClutchDelta,
      avgRegScore: list.reduce((s, t) => s + t.regDominanceScore, 0) / list.length,
      bestTeam,
      teams: sortedRecent,
    }
  })

  careers.sort(
    (a, b) =>
      b.championships - a.championships ||
      b.finalsAppearances - a.finalsAppearances ||
      b.expectedWinPct - a.expectedWinPct ||
      b.totalPointsFor - a.totalPointsFor,
  )

  const completedTeams = allTeams.filter((t) => !t.isPendingPlayoffs)
  const minWeeksBySeason = new Map(
    seasons.map((s) => [s.season, Math.min(8, Math.max(1, s.regularSeasonWeeks))]),
  )
  const qualifiedRegTeams = allTeams.filter(
    (t) => !t.isPendingPlayoffs || t.regWeeksPlayed >= (minWeeksBySeason.get(t.season) ?? 8),
  )
  const regRecordPool = qualifiedRegTeams.length > 0 ? qualifiedRegTeams : allTeams
  const champions = completedTeams.filter((t) => t.isChampion)
  const nonChampions = completedTeams.filter((t) => !t.isChampion)

  const titleFinals = seasons
    .filter((s) => s.champion && s.runnerUp && s.championshipGame)
    .map((s) => ({
      season: s.season,
      winner: `${s.champion!.teamName} (${s.champion!.ownerName})`,
      loser: `${s.runnerUp!.teamName} (${s.runnerUp!.ownerName})`,
      score: `${s.championshipGame!.points.toFixed(1)}–${s.championshipGame!.oppPoints.toFixed(1)}`,
      margin: s.championshipGame!.margin,
    }))

  const years = seasons.map((s) => Number(s.season)).sort((a, b) => a - b)
  const seasonSpan =
    years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : years.length === 1 ? String(years[0]) : '--'

  return {
    leagueName: data.leagueName,
    latestLeagueId: data.latestLeagueId,
    seasonSpan,
    seasonsCount: seasons.length,
    totalTeamSeasons: allTeams.length,
    seasons,
    allTeams,
    careers,
    records: {
      greatestOverall:
        [...completedTeams].sort((a, b) => b.overallDominanceScore - a.overallDominanceScore)[0] ||
        [...allTeams].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] ||
        null,
      greatestRegSeason:
        [...regRecordPool].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] || null,
      bestNonChampion:
        [...nonChampions].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] || null,
      weakestChampion:
        [...champions].sort((a, b) => a.regDominanceScore - b.regDominanceScore)[0] || null,
      highestXwTeam:
        [...regRecordPool].sort((a, b) => b.expectedWinPct - a.expectedWinPct || b.pointsFor - a.pointsFor)[0] || null,
      luckiestSeason: [...regRecordPool].sort((a, b) => b.luckDelta - a.luckDelta)[0] || null,
      unluckiestSeason: [...regRecordPool].sort((a, b) => a.luckDelta - b.luckDelta)[0] || null,
      highestWeekScore: weeklyExtremes.highest,
      lowestWeekScore: weeklyExtremes.lowest,
      biggestTitleBlowout: [...titleFinals].sort((a, b) => b.margin - a.margin)[0] || null,
      closestTitleGame: [...titleFinals].sort((a, b) => a.margin - b.margin)[0] || null,
      mostDominantPlayoffRun:
        [...champions]
          .filter((c) => c.playoffAvgMov != null)
          .sort((a, b) => (b.playoffAvgMov ?? 0) - (a.playoffAvgMov ?? 0))[0] || null,
    },
  }
}
