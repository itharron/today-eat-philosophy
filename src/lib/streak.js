import { addDays, dayKey, recordDay } from './day'
import { STREAK_TITLES } from '../data/copy'

export const STREAK_MILESTONES = [3, 7, 30]

/** 有诊断记录的日子（含已补诊的日子） */
export function activeDaySet(history, makeups = []) {
  const set = new Set()
  history.forEach((record) => {
    const key = recordDay(record)
    if (key) set.add(key)
  })
  makeups.forEach((key) => {
    if (typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key)) set.add(key)
  })
  return set
}

/** 从某天开始向前数连续有记录的天数，返回停下来的那天（缺的那天） */
function walkBack(set, startKey) {
  let cursor = startKey
  let count = 0
  while (set.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return { count, gapDay: cursor }
}

/**
 * 连续诊断天数。
 * - 今天还没诊断不算断签：从昨天开始数
 * - 断签后允许补诊一次：用 makeups 记录补上的日期，补完即计入连续天数
 * - canMakeup 只在「缺口正好一天，且缺口之前还有记录」时成立，避免在空账上刷补诊
 */
export function computeStreak(history = [], options = {}) {
  const { today = new Date(), makeups = [], maxMakeup = 1 } = options
  const set = activeDaySet(history, makeups)
  const todayK = dayKey(today)
  const activeToday = set.has(todayK)
  const anchor = activeToday ? todayK : addDays(todayK, -1)
  const { count, gapDay } = walkBack(set, anchor)

  let canMakeup = false
  let makeupDay = null
  let afterMakeup = count

  if (makeups.length < maxMakeup && !makeups.includes(gapDay)) {
    const before = walkBack(set, addDays(gapDay, -1)).count
    if (before > 0) {
      canMakeup = true
      makeupDay = gapDay
      afterMakeup = count + 1 + before
    }
  }

  return {
    days: count,
    activeToday,
    canMakeup,
    makeupDay,
    afterMakeup,
    usedMakeup: makeups.length,
    maxMakeup,
    title: streakTitle(count),
    nextMilestone: nextMilestone(count)
  }
}

/** 达成 3 / 7 / 30 天给不同称号 */
export function streakTitle(days) {
  let title = null
  STREAK_MILESTONES.forEach((m) => {
    if (days >= m) title = STREAK_TITLES[m]
  })
  return title
}

/** 下一个还没达成的里程碑天数 */
export function nextMilestone(days) {
  return STREAK_MILESTONES.find((m) => days < m) || null
}
