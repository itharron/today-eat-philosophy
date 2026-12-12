import { computeProfile, hashString, mulberry32, pickTable } from './engine'

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * 2–6 人共用一部手机轮流答题后的本地合并：
 * 坐标取中位数、预算取最紧的那个，指数同样取中位数。
 */
export function mergeProfiles(answersList) {
  const profiles = answersList.map((answers) => computeProfile(answers))
  const x = Math.round(median(profiles.map((p) => p.x)) * 1000) / 1000
  const index = Math.round(median(profiles.map((p) => p.index)))
  const tightest = profiles.reduce((min, p) => (p.budgetMax < min.budgetMax ? p : min))
  const anchor = profiles.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best))

  const level = index <= 20 ? 0 : index <= 45 ? 1 : index <= 72 ? 2 : 3
  const band = Math.abs(x) <= 0.2 ? 'middle' : x < 0 ? 'hot' : 'green'
  const segment =
    x <= -0.6 ? 'hot-heavy' : x <= -0.2 ? 'hot' : x <= 0.2 ? 'middle' : x <= 0.6 ? 'green' : 'green-strict'

  return {
    profile: {
      x,
      index,
      level,
      band,
      segment,
      budgetMax: tightest.budgetMax,
      worth: tightest.worth,
      betrayal: Math.round(median(profiles.map((p) => p.betrayal))),
      comfort: median(profiles.map((p) => p.comfort)),
      needId: anchor.needId,
      betrayalId: anchor.betrayalId,
      budgetId: tightest.budgetId,
      hotPercent: Math.round((1 - (x + 1) / 2) * 100)
    },
    members: profiles.map((p) => ({ x: p.x, index: p.index, budgetMax: p.budgetMax }))
  }
}

/** 合并后按人数配一桌菜 */
export function buildTableResult(answersList, options = {}) {
  const { meal = null, now = new Date(), exclusions = {} } = options
  const { profile, members } = mergeProfiles(answersList)
  const people = members.length
  const seed = hashString(`table-${profile.x}-${profile.index}-${meal || ''}-${people}-${now.getTime()}`)
  const picked = pickTable(profile, mulberry32(seed), meal, people, exclusions)
  return { profile, members, ...picked, meal, seed, createdAt: now.getTime() }
}
