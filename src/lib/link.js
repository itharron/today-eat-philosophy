import { QUESTIONS } from '../data/copy'
import DISHES from '../data/dishes.json'
import { ROLE_ORDER, buildReport, buildResult } from './engine'
import { MEALS } from './meal'

const [BETRAYAL_Q, NEED_Q, BUDGET_Q] = QUESTIONS
const MEAL_IDS = MEALS.map((m) => m.id)
const VERSION = '1'
const BASE36 = /^[0-9a-z]+$/
const MAX_SEED = 0xffffffff
const DISH_BY_ID = new Map(DISHES.map((dish) => [dish.id, dish]))

function answersFromIndices(bi, ni, wi) {
  const b = BETRAYAL_Q.options[bi]
  const n = NEED_Q.options[ni]
  const w = BUDGET_Q.options[wi]
  if (!b || !n || !w) return null
  return {
    betrayal: { id: b.id, value: b.value },
    need: { id: n.id, value: n.value },
    budget: { id: w.id, max: w.max, worth: w.worth }
  }
}

/**
 * 三个答案 + 餐次 + 随机种子 + 生成时间 → 可放进 URL 的短串。
 * 末尾再带上当前这一套菜，保证「换一批」之后分享出去的也是同一套。
 */
export function encodePayload(result) {
  if (!result || !result.profile || !result.seed) return ''
  const bi = BETRAYAL_Q.options.findIndex((o) => o.id === result.profile.betrayalId)
  const ni = NEED_Q.options.findIndex((o) => o.id === result.profile.needId)
  const wi = BUDGET_Q.options.findIndex((o) => o.id === result.profile.budgetId)
  const mi = MEAL_IDS.indexOf(result.meal)
  if (bi < 0 || ni < 0 || wi < 0 || mi < 0) return ''
  const dishIds = (result.picks || []).map((dish) => dish.id).join(',')
  return [
    `v${VERSION}`,
    `${bi}${ni}${wi}${mi}`,
    (result.seed >>> 0).toString(36),
    result.createdAt.toString(36),
    dishIds
  ].join('.')
}

export function decodePayload(payload) {
  if (typeof payload !== 'string') return null
  const parts = payload.trim().split('.')
  if (parts.length !== 5) return null
  const [version, head, seed36, ts36, dishPart] = parts
  if (version !== `v${VERSION}`) return null
  if (head.length !== 4 || !BASE36.test(seed36) || !BASE36.test(ts36)) return null

  const digits = head.split('').map((ch) => Number(ch))
  if (digits.some((d) => !Number.isInteger(d))) return null
  const answers = answersFromIndices(digits[0], digits[1], digits[2])
  const meal = MEAL_IDS[digits[3]]
  const seed = parseInt(seed36, 36)
  const at = parseInt(ts36, 36)
  if (!answers || !meal) return null
  if (!Number.isFinite(seed) || seed < 0 || seed > MAX_SEED) return null
  if (!Number.isFinite(at) || at <= 0) return null

  const dishIds = dishPart ? dishPart.split(',').filter(Boolean) : []
  return { answers, meal, seed, at, dishIds }
}

/** 用链接里的参数重放同一份结果；friend=true 时界面要标明来历 */
export function resultFromPayload(payload) {
  const decoded = decodePayload(payload)
  if (!decoded) return null
  const now = new Date(decoded.at)
  const built = buildResult(decoded.answers, now, decoded.meal, { seed: decoded.seed })
  const picks = decoded.dishIds
    .map((id) => DISH_BY_ID.get(id))
    .filter(Boolean)
    .filter((dish, i, list) => list.findIndex((d) => d.id === dish.id) === i)

  if (!picks.length) return { ...built, friend: true }

  picks.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name, 'zh'))
  return {
    ...built,
    picks,
    totalPrice: picks.reduce((sum, d) => sum + d.price, 0),
    totalKcal: picks.reduce((sum, d) => sum + d.kcal, 0),
    maxMinutes: Math.max(...picks.map((d) => d.min)),
    report: buildReport({ profile: built.profile, picks, now, meal: decoded.meal }),
    friend: true
  }
}

export function buildResultLink(result, location = window.location) {
  const payload = encodePayload(result)
  if (!payload) return ''
  return `${location.origin}${location.pathname}${location.search}#r=${payload}`
}

/** 从 location.hash（#r=v1.0123.xxx.yyy）取出 payload */
export function payloadFromHash(hash) {
  const raw = String(hash || '').replace(/^#/, '')
  if (!raw) return null
  return new URLSearchParams(raw).get('r')
}

/** 与本地历史做对比：同坐标 / 同指数时给一句呼应 */
export function compareWithHistory(profile, history = []) {
  const label = (record) => {
    const d = new Date(record.ts)
    return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`
  }
  const coord = history.find((record) => Math.abs(record.x - profile.x) <= 0.06)
  const sameIndex = history.find((record) => record.index === profile.index)

  if (coord && sameIndex) {
    return {
      type: 'both',
      record: coord,
      line: `你的 ${label(coord)} 那次也落在同一坐标、同一个指数——这算重逢。`
    }
  }
  if (coord) {
    return {
      type: 'coord',
      record: coord,
      line: `你 ${label(coord)} 那次的坐标几乎一样。这不是巧合，是习惯。`
    }
  }
  if (sameIndex) {
    return {
      type: 'index',
      record: sameIndex,
      line: `你 ${label(sameIndex)} 那次的被辜负指数也是 ${profile.index}。生活对你挺有规律。`
    }
  }
  return { type: null, record: null, line: '你的本地记录里没有相似的一次，这是你第一次见到这种诊断。' }
}
