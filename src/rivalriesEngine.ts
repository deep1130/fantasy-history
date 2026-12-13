import { resolveOwnerId, resolveSeasonBracket, scoreMatchup } from './bracketUtils'
import type { LeagueHistoryData, SleeperUser } from './sleeperHistory'

export interface HeadToHeadMatchupSummary {
  oppKey: string
  oppName: string
  oppAvatar: string | null
  wins: number
  losses: number
  ties: number
  playoffWins: number
  playoffLosses: number
  games: number
  winPct: number
  pointsFor: number
  pointsAgainst: number
  avgMargin: number
  lastSeason: string
}

export interface OwnerRivalryProfile {
  ownerKey: string
  ownerName: string
  avatarUrl: string | null
  totalWins: number
  totalLosses: number
  totalTies: number
  totalGames: number
  winPct: number
  biggestVictim: HeadToHeadMatchupSummary | null
  biggestNemesis: HeadToHeadMatchupSummary | null
  opponents: HeadToHeadMatchupSummary[]
}

function getAvatar(u?: SleeperUser): string | null {
  if (!u) return null
  if (u.metadata?.avatar) return u.metadata.avatar
  if (u.avatar) return `https://sleepercdn.com/avatars/thumbs/${u.avatar}`
  return null
}

export function computeRivalries(
  data: LeagueHistoryData,
  includeLiveWeek = false,
): OwnerRivalryProfile[] {
  const ownerMeta = new Map<string, { name: string; avatar: string | null; latestYear: number }>()
  const pairMap = new Map<
    string,
    Map<
      string,
      {
        wins: number
        losses: number
        ties: number
        poWins: number
        poLosses: number
        pf: number
        pa: number
        lastSeason: string
      }
    >
  >()

  const recordGame = (
    aKey: string,
    bKey: string,
    aPts: number,
    bPts: number,
    season: string,
    isPlayoff: boolean,
  ) => {
    if (aKey === bKey) return
    if (!pairMap.has(aKey)) pairMap.set(aKey, new Map())
    const inner = pairMap.get(aKey)!
    let entry = inner.get(bKey)
    if (!entry) {
      entry = { wins: 0, losses: 0, ties: 0, poWins: 0, poLosses: 0, pf: 0, pa: 0, lastSeason: season }
      inner.set(bKey, entry)
    }
    entry.pf += aPts
    entry.pa += bPts
    if (Number(season) > Number(entry.lastSeason)) entry.lastSeason = season
    if (aPts > bPts) {
      entry.wins += 1
      if (isPlayoff) entry.poWins += 1
    } else if (aPts < bPts) {
      entry.losses += 1
      if (isPlayoff) entry.poLosses += 1
    } else {
      entry.ties += 1
    }
  }

  for (const s of data.seasons) {
    const yearNum = Number(s.league.season) || 0
    const userMap = new Map(s.users.map((u) => [u.user_id, u]))
    const rosterOwner = new Map<number, string>()

    for (const r of s.rosters) {
      const resolvedOwner = resolveOwnerId(r)
      const u = resolvedOwner ? userMap.get(resolvedOwner) : undefined
      const name = u?.display_name?.trim() || `Owner ${r.roster_id}`
      const key = resolvedOwner || `name:${name.toLowerCase()}`
      rosterOwner.set(r.roster_id, key)
      const prev = ownerMeta.get(key)
      if (!prev || yearNum >= prev.latestYear) {
        ownerMeta.set(key, {
          name,
          avatar: getAvatar(u) ?? prev?.avatar ?? null,
          latestYear: yearNum,
        })
      }
    }

    // Regular season H2H games
    for (let w = 1; w <= s.regularSeasonWeeks; w++) {
      if (!includeLiveWeek && s.liveWeek != null && w === s.liveWeek) continue
      const isLiveProj = includeLiveWeek && s.liveWeek != null && w === s.liveWeek
      const ms = s.weeks[w] || []
      if (!ms.some((m) => scoreMatchup(m, isLiveProj) > 0)) continue
      const byMatchup = new Map<number, typeof ms>()
      for (const m of ms) {
        if (m.matchup_id == null) continue
        const list = byMatchup.get(m.matchup_id) || []
        list.push(m)
        byMatchup.set(m.matchup_id, list)
      }
      for (const pair of byMatchup.values()) {
        if (pair.length !== 2) continue
        const [m1, m2] = pair
        const k1 = rosterOwner.get(m1.roster_id)
        const k2 = rosterOwner.get(m2.roster_id)
        if (!k1 || !k2) continue
        const p1 = scoreMatchup(m1, isLiveProj)
        const p2 = scoreMatchup(m2, isLiveProj)
        if (p1 === 0 && p2 === 0) continue
        recordGame(k1, k2, p1, p2, s.league.season, false)
        recordGame(k2, k1, p2, p1, s.league.season, false)
      }
    }

    // Winners-bracket playoff H2H games (handles 1- or 2-week playoff rounds)
    const resolvedBracket = resolveSeasonBracket(s, includeLiveWeek)
    for (const bg of resolvedBracket.games) {
      const k1 = rosterOwner.get(bg.t1)
      const k2 = rosterOwner.get(bg.t2)
      if (!k1 || !k2) continue
      recordGame(k1, k2, bg.p1, bg.p2, s.league.season, true)
      recordGame(k2, k1, bg.p2, bg.p1, s.league.season, true)
    }
  }

  const profiles: OwnerRivalryProfile[] = []
  for (const [ownerKey, meta] of ownerMeta.entries()) {
    const oppEntries = pairMap.get(ownerKey) || new Map()
    const opponents: HeadToHeadMatchupSummary[] = []
    let totalWins = 0
    let totalLosses = 0
    let totalTies = 0

    for (const [oppKey, rec] of oppEntries.entries()) {
      const opp = ownerMeta.get(oppKey)
      const games = rec.wins + rec.losses + rec.ties
      if (games === 0) continue
      totalWins += rec.wins
      totalLosses += rec.losses
      totalTies += rec.ties
      opponents.push({
        oppKey,
        oppName: opp?.name || oppKey,
        oppAvatar: opp?.avatar ?? null,
        wins: rec.wins,
        losses: rec.losses,
        ties: rec.ties,
        playoffWins: rec.poWins,
        playoffLosses: rec.poLosses,
        games,
        winPct: (rec.wins + 0.5 * rec.ties) / games,
        pointsFor: rec.pf,
        pointsAgainst: rec.pa,
        avgMargin: (rec.pf - rec.pa) / games,
        lastSeason: rec.lastSeason,
      })
    }

    opponents.sort((a, b) => b.games - a.games || b.winPct - a.winPct || b.avgMargin - a.avgMargin)

    const qualifying = opponents.filter((o) => o.games >= 3)
    const pool = qualifying.length > 0 ? qualifying : opponents
    const biggestVictim =
      [...pool]
        .filter((o) => o.wins > o.losses)
        .sort((a, b) => b.wins - b.losses - (a.wins - a.losses) || b.winPct - a.winPct || b.avgMargin - a.avgMargin)[0] ||
      null
    const biggestNemesis =
      [...pool]
        .filter((o) => o.losses > o.wins)
        .sort((a, b) => b.losses - b.wins - (a.losses - a.wins) || a.winPct - b.winPct || a.avgMargin - b.avgMargin)[0] ||
      null

    const totalGames = totalWins + totalLosses + totalTies
    profiles.push({
      ownerKey,
      ownerName: meta.name,
      avatarUrl: meta.avatar,
      totalWins,
      totalLosses,
      totalTies,
      totalGames,
      winPct: totalGames > 0 ? (totalWins + 0.5 * totalTies) / totalGames : 0,
      biggestVictim,
      biggestNemesis,
      opponents,
    })
  }

  profiles.sort((a, b) => b.totalGames - a.totalGames || b.winPct - a.winPct)
  return profiles
}
