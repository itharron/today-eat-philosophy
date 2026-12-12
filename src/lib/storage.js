const KEY = 'teph.history.v1'
const REJECT_KEY = 'teph.rejected.v1'
const MAKEUP_KEY = 'teph.makeup.v1'
const MAX_RECORDS = 60
const MAX_REJECTED = 120
export const HISTORY_WINDOW = 10

export function loadHistory() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveHistory(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_RECORDS)))
  } catch {
    /* 隐私模式或配额满时静默失败，不影响主流程 */
  }
}

export function addRecord(record) {
  const list = loadHistory()
  list.unshift(record)
  saveHistory(list)
  return list
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 忽略 */
  }
  return []
}

/** 最近若干次处方里出现过的菜，用于换一批时优先排除 */
export function recentDishIds(history, window = HISTORY_WINDOW) {
  const ids = []
  history.slice(0, window).forEach((record) => {
    ;(record.dishes || []).forEach((dish) => {
      if (dish && dish.id && !ids.includes(dish.id)) ids.push(dish.id)
    })
  })
  return ids
}

/** 「不想吃」的菜：跨刷新保留，抽菜时优先后置 */
export function loadRejected() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REJECT_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function saveRejected(list) {
  try {
    localStorage.setItem(REJECT_KEY, JSON.stringify(list.slice(0, MAX_REJECTED)))
  } catch {
    /* 隐私模式或配额满时静默失败，不影响主流程 */
  }
}

export function addRejected(id) {
  if (!id) return loadRejected()
  const list = loadRejected().filter((item) => item !== id)
  list.unshift(id)
  saveRejected(list)
  return list
}

export function clearRejected() {
  try {
    localStorage.removeItem(REJECT_KEY)
  } catch {
    /* 忽略 */
  }
  return []
}

/** 补诊状态：记录被补上的日期键，最多一次 */
export function loadMakeup() {
  try {
    const parsed = JSON.parse(localStorage.getItem(MAKEUP_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter((day) => typeof day === 'string') : []
  } catch {
    return []
  }
}

export function saveMakeup(list) {
  try {
    localStorage.setItem(MAKEUP_KEY, JSON.stringify(list.slice(0, 1)))
  } catch {
    /* 忽略 */
  }
}

export function addMakeup(day) {
  const list = loadMakeup()
  if (!day || list.includes(day)) return list
  const next = [day, ...list].slice(0, 1)
  saveMakeup(next)
  return next
}

export function clearMakeup() {
  try {
    localStorage.removeItem(MAKEUP_KEY)
  } catch {
    /* 忽略 */
  }
  return []
}

export function formatTime(ts) {
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
