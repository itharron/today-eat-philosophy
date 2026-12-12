import { dayKey, parseDay, recordDay } from './day'

/** 按天聚合历史：一天多条记录时，指数与客单价取平均 */
export function dayStatsMap(history = []) {
  const map = new Map()
  history.forEach((record) => {
    const key = recordDay(record)
    if (!key) return
    const cur = map.get(key) || { day: key, count: 0, indexSum: 0, priceSum: 0, records: [] }
    cur.count += 1
    cur.indexSum += record.index
    cur.priceSum += record.price
    cur.records.push(record)
    map.set(key, cur)
  })
  map.forEach((stat) => {
    stat.index = Math.round(stat.indexSum / stat.count)
    stat.price = Math.round(stat.priceSum / stat.count)
    stat.records.sort((a, b) => b.ts - a.ts)
  })
  return map
}

/** 指数 → 热力色阶：0 无记录，1 最浅，4 最深 */
export function indexLevel(index) {
  if (index === null || index === undefined) return 0
  if (index <= 20) return 1
  if (index <= 45) return 2
  if (index <= 72) return 3
  return 4
}

/**
 * 月视图热力格：每天一格，颜色深浅按当天指数，空白日子标记为 level 0。
 * 周一为每周第一天，跨月的格子保留（inMonth=false）以便对齐。
 */
export function buildMonthCalendar(history = [], options = {}) {
  const { today = new Date() } = options
  const todayDate = today instanceof Date ? today : new Date(today)
  const year = options.year ?? todayDate.getFullYear()
  const month = options.month ?? todayDate.getMonth() + 1
  const stats = dayStatsMap(history)
  const todayK = dayKey(todayDate)

  const first = new Date(year, month - 1, 1)
  const startPad = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, month, 0).getDate()
  const total = startPad + daysInMonth
  const cells = []

  for (let i = 0; i < total; i++) {
    const date = new Date(year, month - 1, 1 - startPad + i)
    const key = dayKey(date)
    const stat = stats.get(key)
    cells.push({
      day: key,
      date: date.getDate(),
      inMonth: date.getMonth() === month - 1,
      index: stat ? stat.index : null,
      price: stat ? stat.price : null,
      count: stat ? stat.count : 0,
      records: stat ? stat.records : [],
      level: indexLevel(stat ? stat.index : null),
      isToday: key === todayK,
      isFuture: key > todayK
    })
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1]
    const date = parseDay(last.day)
    date.setDate(date.getDate() + 1)
    const key = dayKey(date)
    const stat = stats.get(key)
    cells.push({
      day: key,
      date: date.getDate(),
      inMonth: false,
      index: stat ? stat.index : null,
      price: stat ? stat.price : null,
      count: stat ? stat.count : 0,
      records: stat ? stat.records : [],
      level: indexLevel(stat ? stat.index : null),
      isToday: key === todayK,
      isFuture: key > todayK
    })
  }

  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))

  const monthCells = cells.filter((c) => c.inMonth)
  const recorded = monthCells.filter((c) => c.count > 0)
  const blankCells = monthCells.filter((c) => c.count === 0 && !c.isFuture)
  const avgIndex = recorded.length
    ? Math.round(recorded.reduce((s, c) => s + c.index, 0) / recorded.length)
    : null
  const peak = recorded.reduce(
    (best, c) => (best === null || c.index > best.index ? c : best),
    null
  )

  return {
    year,
    month,
    weeks,
    daysInMonth,
    stats: {
      recordedDays: recorded.length,
      blankDays: blankCells.length,
      totalRecords: monthCells.reduce((s, c) => s + c.count, 0),
      avgIndex,
      peak: peak ? { day: peak.day, index: peak.index } : null
    }
  }
}

/** 上一个月 / 下一个月，跨年自动进位 */
export function shiftMonth(year, month, delta) {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}
