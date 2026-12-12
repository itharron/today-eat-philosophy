// 日期键工具：一律使用本机时区的 YYYY-MM-DD，避免 UTC 跨日把记录算到前一天

const pad2 = (n) => String(n).padStart(2, '0')

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function parseDay(key) {
  const [y, m, d] = String(key).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** 在日期键上加减天数，返回新的日期键 */
export function addDays(key, delta) {
  const d = parseDay(key)
  d.setDate(d.getDate() + delta)
  return dayKey(d)
}

/** Monday = 0 … Sunday = 6 */
export function weekdayIndex(key) {
  return (parseDay(key).getDay() + 6) % 7
}

export function monthLabel(year, month) {
  return `${year} 年 ${month} 月`
}

export const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

/** 记录归属的日期键：新记录自带 day，旧记录用时间戳推算 */
export function recordDay(record) {
  if (!record) return null
  if (record.day) return record.day
  return record.ts ? dayKey(new Date(record.ts)) : null
}
