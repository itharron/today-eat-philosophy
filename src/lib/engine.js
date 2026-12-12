import DISHES from '../data/dishes.json'
import { MEAL_LABEL } from './meal'
import {
  CHIEF_COMPLAINTS,
  HISTORY_BY_NEED,
  DIAGNOSIS_BY_SEGMENT,
  ADVICE_BY_SEGMENT,
  WARNINGS,
  DOCTORS,
  CLOSING_LINES
} from '../data/copy'

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length]

export const AXIS = {
  min: -1,
  max: 1,
  hotLabel: '火锅派',
  greenLabel: '沙拉派'
}

/** 把三道题的答案映射成连续坐标 + 被辜负指数 */
export function computeProfile(answers) {
  const b = answers.betrayal.value
  const c = answers.need.value
  const w = answers.budget.worth
  const budgetMax = answers.budget.max

  let x = -0.62 * c - 0.3 * ((b - 50) / 50) - 0.16 * (w - 0.5)
  x = clamp(x, -1, 1)
  x = Math.round(x * 1000) / 1000

  const index = clamp(Math.round(b * 0.8 + c * 10 + (w - 0.5) * 10), 0, 100)

  const level = index <= 20 ? 0 : index <= 45 ? 1 : index <= 72 ? 2 : 3
  const band = Math.abs(x) <= 0.2 ? 'middle' : x < 0 ? 'hot' : 'green'

  const segment =
    x <= -0.6 ? 'hot-heavy' : x <= -0.2 ? 'hot' : x <= 0.2 ? 'middle' : x <= 0.6 ? 'green' : 'green-strict'

  return {
    x,
    index,
    level,
    band,
    segment,
    budgetMax,
    betrayal: b,
    comfort: c,
    worth: w,
    needId: answers.need.id,
    betrayalId: answers.betrayal.id,
    budgetId: answers.budget.id,
    hotPercent: Math.round((1 - (x + 1) / 2) * 100)
  }
}

/** 坐标 → 人类可读的位置描述 */
export function axisPosition(x) {
  if (x <= -0.6) return '火锅派 · 重度'
  if (x <= -0.2) return '火锅派 · 轻度'
  if (x < 0.2) return '中间地带'
  if (x < 0.6) return '沙拉派 · 轻度'
  return '沙拉派 · 重度'
}

const INDULGENT_MOODS = ['痛快', '堕落', '治愈', '庆祝', '补偿', '取暖', '上瘾', '夜']
const SOBER_MOODS = ['清醒', '轻盈', '自律', '克制', '极简', '训练', '养生']

/* 一餐的结构：主食（碳水）+ 主菜/配菜（荤或素）+ 可选的汤/饮品。 */
export const ROLE_ORDER = { staple: 0, main: 1, side: 2, soup: 3, drink: 4 }
export const ROLE_LABEL = {
  staple: '主食',
  main: '主菜',
  side: '配菜',
  soup: '汤',
  drink: '饮品'
}
export const STAPLE_LABEL = {
  rice: '饭/粉',
  noodle: '面',
  bread: '饼/面包',
  bun: '包子/烧卖',
  dumpling: '饺/馄饨/汤包',
  porridge: '粥',
  grain: '杂粮'
}

/** 是否自带碳水（主食，或本身就是完整的饭/面/饼类主菜） */
const hasCarb = (dish) => Boolean(dish.stapleType)

function scoreDish(dish, profile, meal, rng) {
  const { x, index, band, budgetMax } = profile
  const matchesMeal = !meal || (Array.isArray(dish.meals) && dish.meals.includes(meal))
  let s = 1 - Math.abs(dish.x - x) * 0.9

  if (band === 'middle') {
    if (dish.compromise) s += 0.42
  } else if (dish.compromise) {
    s -= 0.06
  }

  if (meal && matchesMeal) s += 0.22

  if (index >= 70 && dish.mood.some((m) => INDULGENT_MOODS.includes(m))) s += 0.09
  if (index <= 32 && dish.mood.some((m) => SOBER_MOODS.includes(m))) s += 0.07

  if (budgetMax < 900) {
    const target = Math.max(budgetMax * 0.55, 10)
    s += Math.max(0, 1 - Math.abs(dish.price - target) / Math.max(budgetMax, 12)) * 0.07
  }

  s += rng() * 0.18
  return s
}

/**
 * 按真实一餐的结构组合：
 * - 碳水有且只有一份（主食，或自带主食的主菜，如汉堡/披萨/饭类）
 * - 搭配一份主菜或配菜，主料不得与已有菜品重复
 * - 预算允许时再补一份汤/饮品，主料同样不得重复
 * 所有入选菜品总价不超过预算上限。
 * skip 中的菜（近期吃过 / 已否掉 / 本次会话抽到过）不参与组合。
 * 配不出 minPicks 份时返回 null，由调用方决定放宽哪一层排除。
 */
function composeMeal(profile, rng, meal, skip, minPicks = 2) {
  const { budgetMax } = profile
  const matchesMeal = (dish) => !meal || (Array.isArray(dish.meals) && dish.meals.includes(meal))

  const affordable = DISHES.filter((d) => d.price <= budgetMax)
  const affordableMeal = affordable.filter(matchesMeal)

  // 优先当前餐次的菜；该餐次在预算内选择太少时再退回预算池 / 全库
  let pool
  if (affordableMeal.length >= 6) pool = affordableMeal
  else if (affordable.length >= 8) pool = affordable
  else pool = DISHES

  const scored = pool
    .map((dish) => ({ dish, s: scoreDish(dish, profile, meal, rng) }))
    .filter((i) => !skip || !skip.has(i.dish.id))
    .sort((a, b) => b.s - a.s)

  const withinBudget = scored.filter((i) => i.dish.price <= budgetMax)
  const centerSource = (withinBudget.length ? withinBudget : scored).filter(
    (i) => i.dish.role === 'staple' || i.dish.role === 'main'
  )

  const picks = []
  const usedIngredients = new Set()
  let remaining = budgetMax

  // 1) 主位：优先能配出完整一餐的菜
  const canPair = (item) => companionPool(item.dish, scored, remaining - item.dish.price).length > 0
  const centerItem = centerSource.find((i) => canPair(i)) || centerSource[0]

  if (centerItem) {
    picks.push(centerItem.dish)
    usedIngredients.add(centerItem.dish.mainIngredient)
    remaining -= centerItem.dish.price

    // 2) 主菜或配菜：与主食结构互补，且主料不重复
    const companions = companionPool(centerItem.dish, scored, remaining)
    const companion = companions[0]
    if (companion) {
      picks.push(companion)
      usedIngredients.add(companion.mainIngredient)
      remaining -= companion.price

      // 3) 可选的汤 / 饮品
      const extra = scored.find(
        (i) =>
          (i.dish.role === 'soup' || i.dish.role === 'drink') &&
          i.dish.price <= remaining &&
          !usedIngredients.has(i.dish.mainIngredient)
      )
      if (extra) {
        picks.push(extra.dish)
        usedIngredients.add(extra.dish.mainIngredient)
        remaining -= extra.dish.price
      }
    }
  }

  picks.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name, 'zh'))

  if (picks.length < minPicks) return null

  const totalPrice = picks.reduce((sum, d) => sum + d.price, 0)
  const totalKcal = picks.reduce((sum, d) => sum + d.kcal, 0)
  const maxMinutes = picks.length ? Math.max(...picks.map((d) => d.min)) : 0

  return { picks, totalPrice, totalKcal, maxMinutes }
}

/**
 * 抽一餐，逐级放宽排除范围：
 * 1. 同时排除近期吃过、本次会话抽到过、已否掉的菜，以及当前这套
 * 2. 候选不足时先放开历史 / 会话记录，仍保留已否掉的菜与当前这套
 * 3. 仍不足时放开已否掉的菜（当前这套仍然避开，保证换一批有变化）
 * 4. 整库都不够时全部放开
 * relaxed 为 null 表示没有放宽；否则为 'history' / 'all'，界面需要提示。
 */
export function pickDishes(profile, rng, meal = null, exclusions = {}) {
  const { historyIds = [], rejectedIds = [], seenIds = [], currentIds = [] } = exclusions
  const soft = new Set([...historyIds, ...seenIds])
  const hard = new Set(rejectedIds)
  const current = new Set(currentIds)
  const union = (...sets) => new Set(sets.flatMap((set) => [...set]))
  const sameAsCurrent = (picks) =>
    current.size > 0 && picks.length === current.size && picks.every((d) => current.has(d.id))

  const attempts = [
    { skip: union(soft, hard, current), relaxed: null },
    { skip: union(hard, current), relaxed: 'history' },
    { skip: current, relaxed: 'all' },
    { skip: new Set(), relaxed: 'all' }
  ]

  for (const { skip, relaxed } of attempts) {
    const composed = composeMeal(profile, rng, meal, skip)
    if (composed) {
      return { ...composed, relaxed, excludedCount: skip.size, repeated: sameAsCurrent(composed.picks) }
    }
  }

  // 极端情况：整库都配不出两份时，允许单菜方案
  const fallback = composeMeal(profile, rng, meal, new Set(), 1) || {
    picks: [],
    totalPrice: 0,
    totalKcal: 0,
    maxMinutes: 0
  }
  return { ...fallback, relaxed: 'all', excludedCount: 0, repeated: sameAsCurrent(fallback.picks) }
}

/**
 * 主位之外可搭配的菜：
 * - 主位自带碳水 → 只配主菜/配菜（且不能再带碳水），确保同类主食不重复
 * - 主位不带碳水 → 必须补一份主食
 * 同时排除主料重复与超预算的选项。
 */
function companionPool(center, scored, remaining) {
  const centerHasCarb = hasCarb(center)
  return scored
    .filter((i) => {
      const d = i.dish
      if (d.id === center.id || d.price > remaining) return false
      if (d.mainIngredient === center.mainIngredient) return false

      if (centerHasCarb) {
        return !hasCarb(d) && (d.role === 'side' || d.role === 'main')
      }
      return d.role === 'staple'
    })
    .map((i) => ({
      ...i,
      // 自带碳水的主位优先配素菜/小菜，避免整餐过荤
      rank: i.s + (centerHasCarb && i.dish.role === 'side' ? 0.12 : 0)
    }))
    .sort((a, b) => b.rank - a.rank)
    .map((i) => i.dish)
}

const BUDGET_LABEL = {
  cheap: '¥20 以内',
  normal: '¥30 左右',
  decent: '¥60–70',
  splurge: '¥100 以上'
}

/** 生成诊断书 */
export function buildReport({ profile, picks, now = new Date(), meal = null }) {
  const seed = hashString(`${now.getTime()}-${profile.x}-${picks.map((d) => d.id).join(',')}`)
  const rng = mulberry32(seed)

  const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(
    now.getDate()
  ).padStart(2, '0')}`
  const number = `RX-${dateLabel.replace(/\./g, '')}-${String(Math.floor(rng() * 9000) + 1000)}`
  const mealPart = meal ? ` · ${MEAL_LABEL[meal] || '加餐'}` : ''

  return {
    number,
    dateLabel,
    doctor: pick(DOCTORS, rng),
    basis: `依据：火锅派 ${profile.hotPercent}% · 指数 ${profile.index}/100 · 预算 ${
      BUDGET_LABEL[profile.budgetId] || '不限'
    }${mealPart}。`,
    chief: pick(CHIEF_COMPLAINTS[profile.level], rng),
    history: pick(HISTORY_BY_NEED[profile.needId], rng),
    diagnosis: pick(DIAGNOSIS_BY_SEGMENT[profile.segment], rng),
    advice: pick(ADVICE_BY_SEGMENT[profile.segment], rng),
    warning: pick(WARNINGS, rng),
    closing: pick(CLOSING_LINES, rng)
  }
}

export function buildResult(answers, now = new Date(), meal = null, options = {}) {
  const { historyIds = [], rejectedIds = [], seenIds = [], roll = 0, seed = null } = options
  const profile = computeProfile(answers)
  const finalSeed =
    seed === null || seed === undefined
      ? hashString(`${now.getTime()}-${profile.x}-${profile.index}-${meal || ''}-${roll}`)
      : seed >>> 0
  const rng = mulberry32(finalSeed)
  const picked = pickDishes(profile, rng, meal, { historyIds, rejectedIds, seenIds })
  const report = buildReport({ profile, picks: picked.picks, now, meal })
  return { profile, ...picked, report, meal, roll, seed: finalSeed, createdAt: now.getTime() }
}

/**
 * 「换一批」：沿用同一份坐标、指数、餐次与诊断书，只重新抽菜。
 * 当前这套永不重复；吃过的菜与本次会话抽到过的菜参与排除，被否掉的菜优先后置。
 */
export function rerollResult(result, options = {}) {
  const {
    roll = (result.roll || 0) + 1,
    historyIds = [],
    rejectedIds = [],
    seenIds = [],
    now = new Date()
  } = options
  const { profile } = result
  const seed = hashString(
    `${result.createdAt}-${profile.x}-${profile.index}-${result.meal || ''}-${roll}`
  )
  const rng = mulberry32(seed)
  const picked = pickDishes(profile, rng, result.meal, {
    historyIds,
    rejectedIds,
    seenIds,
    currentIds: result.picks.map((d) => d.id)
  })
  return { ...result, ...picked, roll, seed, rerolledAt: now.getTime() }
}

/**
 * 一桌人：按人数配足主食、菜、汤。
 * - 主食 ceil(人数/2) 份、菜 ceil(人数/2)+1 份、汤或饮品 1 份
 * - 主食之外不再出现碳水（每人只有一份主食），主料全程不重复
 * - 总价不超过「人均预算 × 人数」，即预算按最紧的那个人算
 */
export function pickTable(profile, rng, meal = null, people = 2, exclusions = {}) {
  const { historyIds = [], rejectedIds = [], seenIds = [] } = exclusions
  const skip = new Set([...historyIds, ...rejectedIds, ...seenIds])
  const totalBudget = profile.budgetMax * people
  const matchesMeal = (dish) => !meal || (Array.isArray(dish.meals) && dish.meals.includes(meal))

  const affordable = DISHES.filter((d) => d.price <= totalBudget)
  const affordableMeal = affordable.filter(matchesMeal)
  let pool
  if (affordableMeal.length >= 6) pool = affordableMeal
  else if (affordable.length >= 8) pool = affordable
  else pool = DISHES

  const scored = pool
    .map((dish) => ({ dish, s: scoreDish(dish, profile, meal, rng) }))
    .sort((a, b) => b.s - a.s)

  const stapleTarget = Math.max(1, Math.ceil(people / 2))
  const dishTarget = Math.max(2, Math.ceil(people / 2) + 1)
  const soupTarget = 1
  const slotTotal = stapleTarget + dishTarget + soupTarget

  const compose = (withSkip) => {
    const picks = []
    const used = new Set()
    let remaining = totalBudget

    /**
     * 挑 count 份：先找价格不超过「剩余预算 / 剩余名额」的高分菜；
     * 都超了就先拿最便宜的，避免一道菜吃掉整桌预算。
     */
    const take = (list, count) => {
      let taken = 0
      while (taken < count) {
        const candidates = list.filter((item) => {
          const dish = item.dish
          if (withSkip && skip.has(dish.id)) return false
          if (picks.some((p) => p.id === dish.id)) return false
          if (used.has(dish.mainIngredient)) return false
          return dish.price <= remaining
        })
        if (!candidates.length) break

        const slotsLeft = Math.max(1, slotTotal - picks.length)
        const fairCap = remaining / slotsLeft
        const chosen =
          candidates.find((item) => item.dish.price <= fairCap) ||
          [...candidates].sort((a, b) => a.dish.price - b.dish.price)[0]

        picks.push(chosen.dish)
        used.add(chosen.dish.mainIngredient)
        remaining -= chosen.dish.price
        taken += 1
      }
      return taken
    }

    take(
      scored.filter((i) => i.dish.role === 'staple'),
      stapleTarget
    )
    take(
      scored.filter((i) => (i.dish.role === 'main' || i.dish.role === 'side') && !i.dish.stapleType),
      dishTarget
    )
    take(
      scored.filter((i) => i.dish.role === 'soup' || i.dish.role === 'drink'),
      soupTarget
    )

    return picks
  }

  let picks = compose(true)
  if (picks.length < people) picks = compose(false)

  picks.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name, 'zh'))

  const totalPrice = picks.reduce((sum, d) => sum + d.price, 0)
  const totalKcal = picks.reduce((sum, d) => sum + d.kcal, 0)
  const maxMinutes = picks.length ? Math.max(...picks.map((d) => d.min)) : 0

  return {
    picks,
    totalPrice,
    totalKcal,
    maxMinutes,
    people,
    perHead: people ? Math.round(totalPrice / people) : 0,
    perHeadBudget: profile.budgetMax,
    stapleTarget,
    dishTarget
  }
}
