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

/** 依据坐标、被辜负指数、预算与餐次，从菜库中选 1–2 道 */
export function pickDishes(profile, rng, meal = null) {
  const { x, index, band, budgetMax } = profile
  const matchesMeal = (dish) => !meal || (Array.isArray(dish.meals) && dish.meals.includes(meal))

  const affordable = DISHES.filter((d) => d.price <= budgetMax)
  const affordableMeal = affordable.filter(matchesMeal)

  // 优先当前餐次的菜；该餐次在预算内选择太少时再退回预算池 / 全库
  let pool
  if (affordableMeal.length >= 6) pool = affordableMeal
  else if (affordable.length >= 8) pool = affordable
  else pool = DISHES

  const scored = pool.map((dish) => {
    let s = 1 - Math.abs(dish.x - x) * 0.9

    if (band === 'middle') {
      if (dish.compromise) s += 0.42
    } else if (dish.compromise) {
      s -= 0.06
    }

    if (meal && matchesMeal(dish)) s += 0.22

    if (index >= 70 && dish.mood.some((m) => INDULGENT_MOODS.includes(m))) s += 0.09
    if (index <= 32 && dish.mood.some((m) => SOBER_MOODS.includes(m))) s += 0.07

    if (budgetMax < 900) {
      const target = Math.max(budgetMax * 0.55, 10)
      s += Math.max(0, 1 - Math.abs(dish.price - target) / Math.max(budgetMax, 12)) * 0.07
    }

    s += rng() * 0.18
    return { dish, s }
  })

  scored.sort((a, b) => b.s - a.s)
  const first = scored[0]
  const picks = [first.dish]

  const second = scored.find(
    (item) =>
      item.dish.id !== first.dish.id &&
      item.s >= first.s - 0.18 &&
      Math.abs(item.dish.x - first.dish.x) >= 0.12 &&
      (budgetMax >= 900 || item.dish.price + first.dish.price <= budgetMax * 1.1)
  )
  if (second) picks.push(second.dish)

  const totalPrice = picks.reduce((sum, d) => sum + d.price, 0)
  const totalKcal = picks.reduce((sum, d) => sum + d.kcal, 0)
  const maxMinutes = Math.max(...picks.map((d) => d.min))

  return { picks, totalPrice, totalKcal, maxMinutes }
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

export function buildResult(answers, now = new Date(), meal = null) {
  const profile = computeProfile(answers)
  const rng = mulberry32(hashString(`${now.getTime()}-${profile.x}-${profile.index}`))
  const picked = pickDishes(profile, rng, meal)
  const report = buildReport({ profile, picks: picked.picks, now, meal })
  return { profile, ...picked, report, meal, createdAt: now.getTime() }
}
