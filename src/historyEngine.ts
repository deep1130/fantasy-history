import type { LeagueHistoryData, RawSeasonPayload, SleeperUser } from './sleeperHistory'

export interface PlayoffGameLog {
  round: number
  week: number
  points: number
  oppPoints: number
  oppTeamName: string
  won: boolean
  margin: number
  isTitlePath: boolean
  placementMatch: number | null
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
  pfRank: number
  xwRank: number
  pfGapVsNext: number // + for #1 vs #2, - for others vs #1
  ppgGapVsNext: number
  xwGapVsNext: number // percentage points (e.g. +20.1)
  pfOverRest: number
  pctOverRest: number // % above average of all other teams

  // Playoffs
  playoffFinish: number | null // 1 = Champ, 2 = 2nd, etc., null = missed or pending
  isChampion: boolean
  isPendingPlayoffs: boolean
  playoffGames: PlayoffGameLog[]
  playoffPpg: number | null
  playoffAvgMov: number | null

  // Formula Preset Scores (/100)
  regDominanceScore: number // 0..100 pure regular season (xW + Field Separation + Gap vs #2)
  overallDominanceScore: number // 0..100 Balanced (80% Reg + 20% "Just Win" Playoffs)
  playoffMonsterScore: number // 0..100 Playoff Monster (60% Reg + 40% Playoffs PPG & MOV)
  juggernautScore: number // 0..100 Pure Scoring Juggernaut (45% Field + 35% PPG Gap + 20% xW%)
  worstTeamScore: number // 0..100 Hall of Shame (higher = worse season)
  projectedOverallIfChamp: number | null // for in-progress season
}

export interface SeasonSummary {
  season: string
  leagueId: string
  leagueName: string
  status: string
  nTeams: number
  hasMedian: boolean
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

function scoreFromMatchup(
  m: { points: number; projected_points?: number; custom_points?: number | null },
  useProjected = false,
): number {
  if (useProjected && typeof m.projected_points === 'number' && Number.isFinite(m.projected_points)) {
    return m.projected_points
  }
  if (typeof m.custom_points === 'number' && Number.isFinite(m.custom_points)) {
    return m.custom_points
  }
  return Number(m.points) || 0
}

function analyzeSeason(
  raw: RawSeasonPayload,
  weeklyExtremes: { highest: WeeklyScoreRecord | null; lowest: WeeklyScoreRecord | null },
  includeLiveWeek: boolean,
): SeasonSummary {
  const { league, rosters, users, bracket, weeks, playoffWeekStart, regularSeasonWeeks, liveWeek, hasMedian } = raw
  const userMap = new Map(users.map((u) => [u.user_id, u]))

  const regWeeks = Object.keys(weeks)
    .map(Number)
    .filter((w) => {
      if (w < 1 || w > regularSeasonWeeks) return false
      if (!includeLiveWeek && liveWeek != null && w === liveWeek) return false
      const isLiveProj = includeLiveWeek && liveWeek != null && w === liveWeek
      return (weeks[w] || []).some((m) => scoreFromMatchup(m, isLiveProj) > 0)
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
      top3Weeks: number
      poGames: PlayoffGameLog[]
      poFinish: number | null
    }
  >()

  for (const r of rosters) {
    const u = r.owner_id ? userMap.get(r.owner_id) : undefined
    const ownerName = u?.display_name?.trim() || `Owner ${r.roster_id}`
    const teamName = u?.metadata?.team_name?.trim() || ownerName
    const ownerKey = r.owner_id || `name:${ownerName.toLowerCase()}`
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
      top3Weeks: 0,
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
      pts: scoreFromMatchup(m, isLiveProj),
    }))
    const sorted = [...scored].sort((a, b) => b.pts - a.pts)
    const n = scored.length
    const medCut = Math.floor(n / 2)
    const topCut = sorted[medCut - 1]?.pts ?? 0
    const botCut = sorted[medCut]?.pts ?? 0
    const top3Cut = sorted[Math.min(2, sorted.length - 1)]?.pts ?? Infinity

    for (const item of scored) {
      const acc = accMap.get(item.rosterId)
      if (!acc) continue
      acc.regGames += 1
      acc.pf += item.pts
      acc.weeklyPts.push(item.pts)
      if (item.pts >= top3Cut && item.pts > 0) acc.top3Weeks += 1

      const opp =
        item.matchupId != null
          ? scored.find((o) => o.matchupId === item.matchupId && o.rosterId !== item.rosterId)
          : undefined
      if (opp) {
        acc.pa += opp.pts
        if (item.pts > opp.pts) acc.h2hW += 1
        else if (item.pts < opp.pts) acc.h2hL += 1
        else acc.h2hT += 1
      }

      if (item.pts > 0 && !isLiveProj) {
        const rec: WeeklyScoreRecord = {
          season: league.season,
          week: w,
          isPlayoffs: false,
          teamName: acc.teamName,
          ownerName: acc.ownerName,
          points: item.pts,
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
        let medXW = 0
        if (item.pts > botCut) {
          medXW = 1
          acc.medW += 1
        } else if (item.pts < topCut) {
          medXW = 0
          acc.medL += 1
        } else {
          medXW = 0.5
          acc.medW += 0.5
          acc.medL += 0.5
        }
        acc.xWins += h2hXW + medXW
        acc.xGames += 2
      } else {
        acc.xWins += h2hXW
        acc.xGames += 1
      }
    }
  }

  // Playoff bracket parsing
  const champMatch = bracket.find((b) => b.p === 1)
  const thirdMatch = bracket.find((b) => b.p === 3)
  const fifthMatch = bracket.find((b) => b.p === 5)
  if (champMatch) {
    if (champMatch.w != null && accMap.has(champMatch.w)) accMap.get(champMatch.w)!.poFinish = 1
    if (champMatch.l != null && accMap.has(champMatch.l)) accMap.get(champMatch.l)!.poFinish = 2
  }
  if (thirdMatch) {
    if (thirdMatch.w != null && accMap.has(thirdMatch.w)) accMap.get(thirdMatch.w)!.poFinish = 3
    if (thirdMatch.l != null && accMap.has(thirdMatch.l)) accMap.get(thirdMatch.l)!.poFinish = 4
  }
  if (fifthMatch) {
    if (fifthMatch.w != null && accMap.has(fifthMatch.w)) accMap.get(fifthMatch.w)!.poFinish = 5
    if (fifthMatch.l != null && accMap.has(fifthMatch.l)) accMap.get(fifthMatch.l)!.poFinish = 6
  }

  let projectedChampWinner: number | null = null

  for (const bm of bracket) {
    if (bm.t1 == null || bm.t2 == null) continue
    const w = playoffWeekStart + (bm.r - 1)
    if (!includeLiveWeek && liveWeek != null && w === liveWeek) continue
    const isLiveProj = includeLiveWeek && liveWeek != null && w === liveWeek
    const ms = weeks[w] || []
    const m1 = ms.find((x) => x.roster_id === bm.t1)
    const m2 = ms.find((x) => x.roster_id === bm.t2)
    if (!m1 || !m2) continue
    const p1 = scoreFromMatchup(m1, isLiveProj)
    const p2 = scoreFromMatchup(m2, isLiveProj)
    if (p1 <= 0 && p2 <= 0) continue

    const t1Won = bm.w != null ? bm.w === bm.t1 : p1 >= p2
    const t2Won = bm.w != null ? bm.w === bm.t2 : p2 > p1

    // If this placement matchup is live and not yet finalized, project its placement finish
    if (isLiveProj && bm.w == null && bm.p != null) {
      const winnerId = t1Won ? bm.t1 : bm.t2
      const loserId = t1Won ? bm.t2 : bm.t1
      if (bm.p === 1) {
        if (accMap.has(winnerId)) accMap.get(winnerId)!.poFinish = 1
        if (accMap.has(loserId)) accMap.get(loserId)!.poFinish = 2
        projectedChampWinner = winnerId
      } else if (bm.p === 3) {
        if (accMap.has(winnerId)) accMap.get(winnerId)!.poFinish = 3
        if (accMap.has(loserId)) accMap.get(loserId)!.poFinish = 4
      } else if (bm.p === 5) {
        if (accMap.has(winnerId)) accMap.get(winnerId)!.poFinish = 5
        if (accMap.has(loserId)) accMap.get(loserId)!.poFinish = 6
      }
    }

    const isTitlePath = bm.p == null || bm.p === 1
    const a1 = accMap.get(bm.t1)
    const a2 = accMap.get(bm.t2)
    if (a1 && a2) {
      a1.poGames.push({
        round: bm.r,
        week: w,
        points: p1,
        oppPoints: p2,
        oppTeamName: a2.teamName,
        won: t1Won,
        margin: p1 - p2,
        isTitlePath,
        placementMatch: bm.p ?? null,
      })
      a2.poGames.push({
        round: bm.r,
        week: w,
        points: p2,
        oppPoints: p1,
        oppTeamName: a1.teamName,
        won: t2Won,
        margin: p2 - p1,
        isTitlePath,
        placementMatch: bm.p ?? null,
      })
      if (!isLiveProj && p1 > (weeklyExtremes.highest?.points ?? -Infinity)) {
        weeklyExtremes.highest = {
          season: league.season,
          week: w,
          isPlayoffs: true,
          teamName: a1.teamName,
          ownerName: a1.ownerName,
          points: p1,
          oppTeamName: a2.teamName,
          oppPoints: p2,
        }
      }
      if (!isLiveProj && p2 > (weeklyExtremes.highest?.points ?? -Infinity)) {
        weeklyExtremes.highest = {
          season: league.season,
          week: w,
          isPlayoffs: true,
          teamName: a2.teamName,
          ownerName: a2.ownerName,
          points: p2,
          oppTeamName: a1.teamName,
          oppPoints: p1,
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
  const ppgVariance =
    baseArr.length > 1
      ? baseArr.reduce((s, t) => s + (t.ppg - avgPpg) ** 2, 0) / baseArr.length
      : 0
  const leaguePpgStdDev = Math.max(avgPpg * 0.05, Math.sqrt(ppgVariance), 1)
  const byPpg = [...baseArr].sort((a, b) => b.ppg - a.ppg)
  const byXw = [...baseArr].sort((a, b) => b.xwPct - a.xwPct)
  const isPendingPlayoffs = league.status !== 'complete' && !champMatch?.w && projectedChampWinner == null

  const teams: SeasonTeamRecord[] = baseArr.map((st) => {
    const others = baseArr.filter((o) => o.rosterId !== st.rosterId)
    const restAvgPpg = others.length > 0 ? others.reduce((s, o) => s + o.ppg, 0) / others.length : avgPpg
    const restAvgPf = others.length > 0 ? others.reduce((s, o) => s + o.pf, 0) / others.length : st.pf
    const pfOverRest = st.pf - restAvgPf
    const pctOverRest = restAvgPpg > 0 ? (st.ppg / restAvgPpg - 1) * 100 : 0
    const pfZScore = (st.ppg - avgPpg) / leaguePpgStdDev

    const pfRank = byPpg.findIndex((o) => o.rosterId === st.rosterId) + 1
    const xwRank = byXw.findIndex((o) => o.rosterId === st.rosterId) + 1
    const refPpg = pfRank === 1 ? (byPpg[1]?.ppg ?? st.ppg) : (byPpg[0]?.ppg ?? st.ppg)
    const refPf = pfRank === 1 ? (byPpg[1]?.pf ?? st.pf) : (byPpg[0]?.pf ?? st.pf)
    const refXw = xwRank === 1 ? (byXw[1]?.xwPct ?? st.xwPct) : (byXw[0]?.xwPct ?? st.xwPct)

    const ppgGapVsNext = st.ppg - refPpg
    const ppgGapPct = restAvgPpg > 0 ? (ppgGapVsNext / restAvgPpg) * 100 : 0
    const pfGapVsNext = st.pf - refPf
    const xwGapVsNext = (st.xwPct - refXw) * 100

    const titleGames = st.poGames.filter((g) => g.isTitlePath).sort((a, b) => a.round - b.round)
    const titleWins = titleGames.filter((g) => g.won).length
    const playoffPpg =
      titleGames.length > 0 ? titleGames.reduce((s, g) => s + g.points, 0) / titleGames.length : null
    const playoffAvgMov =
      titleGames.length > 0 ? titleGames.reduce((s, g) => s + g.margin, 0) / titleGames.length : null
    const poPctOverRest =
      playoffPpg != null && restAvgPpg > 0 ? (playoffPpg / restAvgPpg - 1) * 100 : 0
    const poMovPct =
      playoffAvgMov != null && restAvgPpg > 0 ? (playoffAvgMov / restAvgPpg) * 100 : 0

    // Weekly consistency & floor
    const variance =
      st.weeklyPts.length > 1
        ? st.weeklyPts.reduce((sum, p) => sum + (p - st.ppg) ** 2, 0) / st.weeklyPts.length
        : 0
    const scoreStdDev = Number(Math.sqrt(variance).toFixed(1))
    const lowestWeek = st.weeklyPts.length > 0 ? Math.min(...st.weeklyPts) : 0
    const highestWeek = st.weeklyPts.length > 0 ? Math.max(...st.weeklyPts) : 0

    // 1. Regular Season Dominance (/100) — scoring-format independent & Z-score adjusted:
    // xW% (26/80) + xW% Gap vs #2 (16/80) + Field Separation (% over rest + Z-score, 20/80) + % PPG Gap vs #2 (18/80)
    const fieldNorm = Math.max(0, Math.min(1, 0.5 * (pctOverRest / 21) + 0.5 * (pfZScore / 2.15)))
    const gapNorm = ppgGapPct > 0 ? Math.min(1, ppgGapPct / 9.1) : 0

    const xwPart = Math.max(0, Math.min(26, ((st.xwPct - 0.5) / 0.36) * 26))
    const xwGapPart = xwGapVsNext > 0 ? Math.min(16, (xwGapVsNext / 20.1) * 16) : 0
    const fieldPart = fieldNorm * 20
    const pfGapPart = gapNorm * 18
    const reg80 = xwPart + xwGapPart + fieldPart + pfGapPart
    const regDominanceScore = Number(((reg80 / 80) * 100).toFixed(1))

    // 2. Balanced Overall (/100) — 80% Reg + 20% "Just Win" Playoffs (18 Title + max 2 format-normalized MOV)
    const finishPts = st.poFinish === 1 ? 18 : st.poFinish === 2 ? 5 : st.poFinish === 3 ? 2 : 0
    const poBonus =
      st.poFinish === 1 && titleGames.length > 0
        ? Math.max(0, Math.min(2, (poMovPct / 45) * 2))
        : 0
    const overallDominanceScore = Number((reg80 + finishPts + poBonus).toFixed(1))
    const projectedOverallIfChamp = isPendingPlayoffs ? Number((reg80 + 19).toFixed(1)) : null

    // 3. Playoff Monster (/100) — 60% Reg + 40% Playoffs, weighted by playoff wins to guard against 1-game flukes
    const pmFinish = st.poFinish === 1 ? 20 : st.poFinish === 2 ? 8 : st.poFinish === 3 ? 3 : 0
    const poSampleWeight = titleWins >= 2 ? 1 : titleWins === 1 ? 0.65 : 0.3
    const pmPerf =
      titleGames.length > 0
        ? (Math.max(0, Math.min(10, (poPctOverRest / 55) * 10)) +
            Math.max(0, Math.min(10, (poMovPct / 45) * 10))) *
          poSampleWeight
        : 0
    const playoffMonsterScore = Number((regDominanceScore * 0.6 + pmFinish + pmPerf).toFixed(1))

    // 4. Pure Scoring Juggernaut (/100) — 45% Field Separation (Z + %) + 35% % PPG Gap vs #2 + 20% xW%
    const juggField = fieldNorm * 45
    const juggGap = gapNorm * 35
    const juggXw = Math.max(0, Math.min(20, ((st.xwPct - 0.5) / 0.36) * 20))
    const juggernautScore = Number((juggField + juggGap + juggXw).toFixed(1))

    // 5. Hall of Shame / Worst Team Score (/100) — mirror of Greatest Teams:
    // Below-50% xW% (30) + Below-Field Z+% (25) + Dead-Last % PPG Gap (15) + Dead-Last xW% Gap (15) + Below-50% Record (15)
    const totGames = st.actualWins + st.actualLosses + st.h2hT
    const actualWinPct = totGames > 0 ? (st.actualWins + 0.5 * st.h2hT) / totGames : 0.5
    const nTeamsCount = baseArr.length
    const secondLastPpg = nTeamsCount >= 2 ? byPpg[nTeamsCount - 2].ppg : st.ppg
    const secondLastXw = nTeamsCount >= 2 ? byXw[nTeamsCount - 2].xwPct : st.xwPct
    const lastPpgDeficitPct =
      pfRank === nTeamsCount && restAvgPpg > 0 ? ((secondLastPpg - st.ppg) / restAvgPpg) * 100 : 0
    const lastXwDeficit = xwRank === nTeamsCount ? (secondLastXw - st.xwPct) * 100 : 0

    const badXw = Math.max(0, Math.min(30, ((0.5 - st.xwPct) / 0.4) * 30))
    const badFieldNorm = Math.max(0, Math.min(1, 0.5 * (-pctOverRest / 30) + 0.5 * (-pfZScore / 2.25)))
    const badField = badFieldNorm * 25
    const badPfGap = lastPpgDeficitPct > 0 ? Math.min(15, (lastPpgDeficitPct / 9.1) * 15) : 0
    const badXwGap = lastXwDeficit > 0 ? Math.min(15, (lastXwDeficit / 18) * 15) : 0
    const badRec = Math.max(0, Math.min(15, ((0.5 - actualWinPct) / 0.42) * 15))
    const worstTeamScore = Number((badXw + badField + badPfGap + badXwGap + badRec).toFixed(1))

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
      pfRank,
      xwRank,
      pfGapVsNext,
      ppgGapVsNext,
      xwGapVsNext,
      pfOverRest,
      pctOverRest,
      playoffFinish: st.poFinish,
      isChampion: st.poFinish === 1,
      isPendingPlayoffs,
      playoffGames: titleGames,
      playoffPpg,
      playoffAvgMov,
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

    const allPoGames = list.flatMap((t) => t.playoffGames)
    const playoffWins = allPoGames.filter((g) => g.won).length
    const playoffLosses = allPoGames.filter((g) => !g.won).length
    const playoffPpg =
      allPoGames.length > 0
        ? allPoGames.reduce((s, g) => s + g.points, 0) / allPoGames.length
        : null
    const playoffClutchDelta =
      playoffPpg != null && careerPpg > 0 ? Number((playoffPpg - careerPpg).toFixed(1)) : null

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
        [...allTeams].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] || null,
      bestNonChampion:
        [...nonChampions].sort((a, b) => b.regDominanceScore - a.regDominanceScore)[0] || null,
      weakestChampion:
        [...champions].sort((a, b) => a.regDominanceScore - b.regDominanceScore)[0] || null,
      highestXwTeam:
        [...allTeams].sort((a, b) => b.expectedWinPct - a.expectedWinPct || b.pointsFor - a.pointsFor)[0] || null,
      luckiestSeason: [...allTeams].sort((a, b) => b.luckDelta - a.luckDelta)[0] || null,
      unluckiestSeason: [...allTeams].sort((a, b) => a.luckDelta - b.luckDelta)[0] || null,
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
