// 餐次判定：用本机时间把一天切成早餐 / 午餐 / 晚餐 / 加餐（下午茶、夜宵都算加餐）

export const MEALS = [
  { id: 'breakfast', label: '早餐', range: '05:00–10:00' },
  { id: 'lunch', label: '午餐', range: '10:00–14:00' },
  { id: 'dinner', label: '晚餐', range: '17:00–21:00' },
  { id: 'snack', label: '加餐', range: '14:00–17:00 · 21:00 后' }
]

export const MEAL_LABEL = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
}

/** 依据本机时间返回当前餐次 id */
export function detectMeal(date = new Date()) {
  const hour = date.getHours() + date.getMinutes() / 60
  if (hour >= 5 && hour < 10) return 'breakfast'
  if (hour >= 10 && hour < 14) return 'lunch'
  if (hour >= 14 && hour < 17) return 'snack' // 下午茶
  if (hour >= 17 && hour < 21) return 'dinner'
  return 'snack' // 21:00–次日 05:00，夜宵
}

/** 生成用于界面的餐次描述；isAuto 为 false 时说明是手动覆盖 */
export function describeMeal(meal, date = new Date(), isAuto = true) {
  const base = MEALS.find((m) => m.id === meal) || MEALS[0]
  if (base.id === 'snack') {
    let label = '加餐'
    if (isAuto) {
      const hour = date.getHours() + date.getMinutes() / 60
      label = hour >= 14 && hour < 17 ? '下午茶' : '夜宵'
    }
    return {
      id: 'snack',
      label,
      base: base.label,
      range: base.range,
      hint: '下午茶、夜宵都算加餐'
    }
  }
  return {
    id: base.id,
    label: base.label,
    base: base.label,
    range: base.range,
    hint: '按本机时间自动判断'
  }
}
