import { WEEKDAY_LABELS, addDays, dayKey, parseDay, recordDay } from './day'
import { dayStatsMap } from './calendar'
import { computePersona } from './persona'

export const INDULGENCE_LINE = 60

/**
 * 近 7 天周报：平均被辜负指数、放纵率（指数 ≥ 60 的占比）、平均客单价、
 * 以及人格是否相对「7 天之前的历史」发生了漂移。
 */
export function buildWeekly(history = [], options = {}) {
  const { today = new Date() } = options
  const toKey = dayKey(today instanceof Date ? today : new Date(today))
  const fromKey = addDays(toKey, -6)
  const stats = dayStatsMap(history)

  const days = []
  for (let i = 0; i < 7; i++) {
    const key = addDays(fromKey, i)
    const stat = stats.get(key)
    days.push({
      day: key,
      weekday: WEEKDAY_LABELS[(parseDay(key).getDay() + 6) % 7],
      index: stat ? stat.index : null,
      price: stat ? stat.price : null,
      count: stat ? stat.count : 0
    })
  }

  const recent = history.filter((record) => {
    const key = recordDay(record)
    return key && key >= fromKey && key <= toKey
  })
  const older = history.filter((record) => {
    const key = recordDay(record)
    return key && key < fromKey
  })

  const count = recent.length
  const avgIndex = count ? Math.round(recent.reduce((s, r) => s + r.index, 0) / count) : null
  const indulgent = recent.filter((r) => r.index >= INDULGENCE_LINE).length
  const indulgenceRate = count ? Math.round((indulgent / count) * 100) : null
  const avgPrice = count ? Math.round(recent.reduce((s, r) => s + r.price, 0) / count) : null

  const recentPersona = computePersona(recent).persona
  const olderPersona = computePersona(older).persona
  const comparable = count >= 3 && older.length >= 3
  const drifted = comparable && recentPersona.id !== olderPersona.id

  const recordedDays = days.filter((d) => d.count > 0)
  const peak = recordedDays.reduce((best, d) => (best === null || d.index > best.index ? d : best), null)

  return {
    from: fromKey,
    to: toKey,
    label: `${fromKey.slice(5).replace('-', '.')} — ${toKey.slice(5).replace('-', '.')}`,
    days,
    count,
    activeDays: recordedDays.length,
    avgIndex,
    indulgenceRate,
    indulgentCount: indulgent,
    avgPrice,
    peak,
    persona: { recent: recentPersona, older: olderPersona, comparable, drifted }
  }
}
