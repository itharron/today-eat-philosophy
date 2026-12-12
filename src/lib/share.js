import { axisPosition } from './engine'
import { SHARE_TAGS } from '../data/copy'

const SERIF = '"Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", STSong, SimSun, serif'
const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'

const COLORS = {
  paper: '#f6f0e4',
  paperDeep: '#ece1cd',
  ink: '#1b1917',
  soft: '#6b6359',
  chili: '#b23a2c',
  leaf: '#4e7350',
  brass: '#b08a3e'
}

export function buildShareText(result, persona) {
  const { profile, picks, report } = result
  const dishes = picks.map((d) => d.name).join(' + ')
  const meal = result.mealInfo ? `餐次：${result.mealInfo.label}` : ''
  const lines = [
    '【今日饮食诊断书】',
    `${report.number} ｜ ${report.dateLabel}`,
    meal,
    `坐标：火锅派 ${profile.hotPercent}% / 沙拉派 ${100 - profile.hotPercent}%（${axisPosition(profile.x)}）`,
    `被辜负指数：${profile.index}/100`,
    `处方：${dishes}`,
    '',
    report.diagnosis,
    report.advice,
    persona ? `饮食人格：${persona.name}（${persona.en}）` : '',
    '',
    '—— 今天吃什么哲学 · 饮食情绪诊断',
    SHARE_TAGS.join(' ')
  ]
  return lines.filter((l) => l !== null).join('\n')
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* 回退到 execCommand */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const NO_LINE_START = '。，、；：！？）》」』】…%'

function wrapLines(ctx, text, maxWidth) {
  const lines = []
  let line = ''
  for (const ch of text) {
    const test = line + ch
    if (line && ctx.measureText(test).width > maxWidth) {
      if (NO_LINE_START.includes(ch)) {
        // 悬挂标点，避免标点单独占一行
        lines.push(test)
        line = ''
      } else {
        lines.push(line)
        line = ch
      }
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function clipLines(lines, maxLines) {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[kept.length - 1] = kept[kept.length - 1].replace(/[，、；：,\s]+$/, '') + '…'
  return kept
}

/** 把字号收到 maxWidth 以内，避免长文本压到相邻的列或价格 */
function fitText(ctx, text, maxWidth, baseSize, weight = '700', family = SERIF, minSize = 16) {
  let size = baseSize
  ctx.font = `${weight} ${size}px ${family}`
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1
    ctx.font = `${weight} ${size}px ${family}`
  }
  return size
}

export function renderShareCanvas(result, persona) {
  const { profile, picks, report } = result
  const W = 750
  const H = 1240
  const canvas = document.createElement('canvas')
  const scale = 2
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  const pad = 52
  const innerW = W - pad * 2

  paintPaper(ctx, W, H)

  // 页眉
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('TODAY EAT PHILOSOPHY ／ 饮食情绪诊断', pad, 96)

  ctx.fillStyle = COLORS.ink
  ctx.font = `600 62px ${SERIF}`
  ctx.fillText('诊断书', pad, 176)

  ctx.textAlign = 'right'
  ctx.font = `400 21px ${SANS}`
  ctx.fillStyle = COLORS.soft
  ctx.fillText(report.number, W - pad, 138)
  ctx.fillText(report.dateLabel, W - pad, 168)
  ctx.textAlign = 'left'

  ctx.strokeStyle = COLORS.ink
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, 206)
  ctx.lineTo(W - pad, 206)
  ctx.stroke()

  // 被辜负指数
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('被辜负指数', pad, 258)

  const idxColor = profile.index >= 72 ? COLORS.chili : profile.index >= 40 ? COLORS.brass : COLORS.leaf
  ctx.fillStyle = idxColor
  ctx.font = `700 104px ${SERIF}`
  ctx.fillText(String(profile.index), pad - 4, 358)
  const numWidth = ctx.measureText(String(profile.index)).width
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 26px ${SANS}`
  ctx.fillText('/ 100', pad + numWidth + 12, 356)

  // 指数条
  const barY = 386
  const barW = innerW
  ctx.fillStyle = 'rgba(27,25,23,0.1)'
  roundRect(ctx, pad, barY, barW, 10, 5)
  ctx.fill()
  ctx.fillStyle = idxColor
  roundRect(ctx, pad, barY, Math.max(8, (profile.index / 100) * barW), 10, 5)
  ctx.fill()
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 18px ${SANS}`
  ctx.fillText('冷静', pad, barY + 36)
  ctx.textAlign = 'right'
  ctx.fillText('被生活摩擦', pad + barW, barY + 36)
  ctx.textAlign = 'left'

  // 坐标轴
  const axisY = 470
  ctx.strokeStyle = 'rgba(27,25,23,0.5)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(pad, axisY)
  ctx.lineTo(W - pad, axisY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(W - pad, axisY)
  ctx.lineTo(W - pad - 10, axisY - 5)
  ctx.lineTo(W - pad - 10, axisY + 5)
  ctx.closePath()
  ctx.fillStyle = 'rgba(27,25,23,0.5)'
  ctx.fill()

  const markerX = pad + ((profile.x + 1) / 2) * innerW
  ctx.beginPath()
  ctx.arc(markerX, axisY, 11, 0, Math.PI * 2)
  ctx.fillStyle = COLORS.chili
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = COLORS.paper
  ctx.stroke()

  ctx.font = `400 21px ${SANS}`
  ctx.fillStyle = COLORS.chili
  ctx.textAlign = 'left'
  ctx.fillText(`火锅派 ${profile.hotPercent}%`, pad, axisY + 40)
  ctx.fillStyle = COLORS.leaf
  ctx.textAlign = 'right'
  ctx.fillText(`沙拉派 ${100 - profile.hotPercent}%`, W - pad, axisY + 40)
  ctx.textAlign = 'left'

  // 处方
  let y = 570
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('处　方', pad, y)
  y += 14
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, y)
  ctx.lineTo(W - pad, y)
  ctx.stroke()

  y += 56
  picks.forEach((dish) => {
    const priceText = `¥${dish.price} · ${dish.kcal}kcal`
    ctx.fillStyle = COLORS.ink
    ctx.font = `400 34px ${SANS}`
    ctx.fillText(dish.emoji, pad, y)
    ctx.font = `400 21px ${SANS}`
    const priceW = ctx.measureText(priceText).width
    ctx.fillStyle = COLORS.ink
    fitText(ctx, dish.name, W - pad - priceW - 24 - (pad + 56), 36, '600')
    ctx.fillText(dish.name, pad + 56, y)
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 21px ${SANS}`
    ctx.textAlign = 'right'
    ctx.fillText(priceText, W - pad, y - 2)
    ctx.textAlign = 'left'
    y += 54
  })

  // 诊断依据
  y += 10
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 20px ${SANS}`
  ctx.fillText(report.basis, pad, y)

  // 诊断摘要
  y += 48
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('诊　断', pad, y)

  y += 40
  const lineHeight = 41
  const bodyTop = y
  const bodyLimit = 970
  const maxTotalLines = Math.max(3, Math.floor((bodyLimit - bodyTop) / lineHeight))

  ctx.fillStyle = COLORS.ink
  ctx.font = `400 25px ${SERIF}`
  const diagLines = wrapLines(ctx, report.diagnosis.replace(/^诊断：/, ''), innerW)
  const adviceLines = wrapLines(ctx, report.advice.replace(/^医嘱：/, ''), innerW)

  const diagBudget = Math.min(diagLines.length, Math.max(2, Math.ceil(maxTotalLines / 2)))
  const keptDiag = clipLines(diagLines, diagBudget)
  const keptAdvice = clipLines(adviceLines, Math.max(2, maxTotalLines - keptDiag.length))

  keptDiag.forEach((l, i) => ctx.fillText(l, pad, y + i * lineHeight))
  y += keptDiag.length * lineHeight + 14
  keptAdvice.forEach((l, i) => ctx.fillText(l, pad, y + i * lineHeight))
  y += (keptAdvice.length - 1) * lineHeight

  // 饮食人格
  let personaY = Math.max(y + 62, 1010)
  personaY = Math.min(personaY, 1064)
  if (persona) {
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 22px ${SANS}`
    ctx.fillText('饮食人格', pad, personaY - 36)
    ctx.fillStyle = COLORS.brass
    ctx.font = `600 28px ${SERIF}`
    ctx.fillText(`${persona.name} · ${persona.en}`, pad, personaY)
  }

  // 落款
  const footY = H - 92
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, footY - 40)
  ctx.lineTo(W - pad, footY - 40)
  ctx.stroke()

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 21px ${SANS}`
  ctx.fillText(report.doctor, pad, footY)
  ctx.fillText('今天吃什么哲学 · 饮食情绪诊断', pad, footY + 28)

  // 印章
  stamp(ctx, W - 128, footY - 22)

  return canvas
}

export function downloadShareImage(result, persona) {
  return saveCanvas(renderShareCanvas(result, persona), `诊断书-${result.report.number}.png`)
}

/** 纸面底纹与双层边框，周报 / 一桌人共用 */
function paintPaper(ctx, W, H) {
  ctx.fillStyle = COLORS.paper
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(27,25,23,0.14)'
  ctx.lineWidth = 1
  for (let y = 0; y < H; y += 34) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  ctx.strokeStyle = COLORS.ink
  ctx.lineWidth = 3
  ctx.strokeRect(22, 22, W - 44, H - 44)
  ctx.lineWidth = 1
  ctx.strokeRect(30, 30, W - 60, H - 60)
}

function stamp(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.16)
  ctx.strokeStyle = COLORS.chili
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 50, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = COLORS.chili
  ctx.font = `600 23px ${SERIF}`
  ctx.textAlign = 'center'
  ctx.fillText('已诊断', 0, -3)
  ctx.font = `400 13px ${SANS}`
  ctx.fillText('不能当饭吃', 0, 24)
  ctx.restore()
  ctx.textAlign = 'left'
}

function saveCanvas(canvas, filename) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)
      resolve(true)
    }, 'image/png')
  })
}

/** 近七日周报分享图 */
export function renderWeeklyCanvas(weekly) {
  const W = 750
  const H = 1320
  const canvas = document.createElement('canvas')
  const scale = 2
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  const pad = 52
  const innerW = W - pad * 2

  paintPaper(ctx, W, H)

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('WEEKLY DIET REPORT ／ 近七日', pad, 96)

  ctx.fillStyle = COLORS.ink
  ctx.font = `600 62px ${SERIF}`
  ctx.fillText('周报', pad, 176)

  ctx.textAlign = 'right'
  ctx.font = `400 21px ${SANS}`
  ctx.fillStyle = COLORS.soft
  ctx.fillText(weekly.label, W - pad, 140)
  ctx.fillText(`${weekly.count} 次诊断 · ${weekly.activeDays} 天`, W - pad, 170)
  ctx.textAlign = 'left'

  ctx.strokeStyle = COLORS.ink
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, 210)
  ctx.lineTo(W - pad, 210)
  ctx.stroke()

  const stat = (x, y, label, value, color) => {
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 20px ${SANS}`
    ctx.fillText(label, x, y)
    ctx.fillStyle = color || COLORS.ink
    fitText(ctx, value, innerW / 2 - 20, 54)
    ctx.fillText(value, x, y + 64)
  }

  const half = innerW / 2
  stat(pad, 262, '平均被辜负指数', weekly.avgIndex === null ? '—' : String(weekly.avgIndex), COLORS.chili)
  stat(pad + half, 262, '放纵率', weekly.indulgenceRate === null ? '—' : `${weekly.indulgenceRate}%`)
  stat(pad, 382, '平均客单价', weekly.avgPrice === null ? '—' : `¥${weekly.avgPrice}`)
  stat(
    pad + half,
    382,
    '最高的一天',
    weekly.peak ? weekly.peak.day.slice(5).replace('-', '.') : '—',
    COLORS.brass
  )

  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, 474)
  ctx.lineTo(W - pad, 474)
  ctx.stroke()

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('逐 日 指 数', pad, 516)

  const barX = pad + 118
  const barW = W - pad - 58 - barX
  const maxValue = Math.max(60, ...weekly.days.map((d) => (d.index === null ? 0 : d.index)))
  weekly.days.forEach((day, i) => {
    const y = 566 + i * 44
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 19px ${SANS}`
    ctx.fillText(day.day.slice(5).replace('-', '.'), pad, y + 13)
    ctx.fillStyle = 'rgba(27,25,23,0.45)'
    ctx.fillText(`周${day.weekday}`, pad + 66, y + 13)

    ctx.fillStyle = 'rgba(27,25,23,0.08)'
    roundRect(ctx, barX, y, barW, 14, 7)
    ctx.fill()

    if (day.index !== null) {
      ctx.fillStyle = 'rgba(178,58,44,0.72)'
      roundRect(ctx, barX, y, Math.max(10, (day.index / maxValue) * barW), 14, 7)
      ctx.fill()
    }

    ctx.fillStyle = COLORS.ink
    ctx.font = `400 19px ${SANS}`
    ctx.textAlign = 'right'
    ctx.fillText(day.index === null ? '—' : String(day.index), W - pad, y + 13)
    ctx.textAlign = 'left'
  })

  const barsBottom = 566 + 6 * 44 + 30
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.beginPath()
  ctx.moveTo(pad, barsBottom + 24)
  ctx.lineTo(W - pad, barsBottom + 24)
  ctx.stroke()

  let y = barsBottom + 68
  ctx.fillStyle = COLORS.soft
  ctx.font = `400 21px ${SANS}`
  ctx.fillText('人 格 漂 移', pad, y)

  y += 44
  ctx.fillStyle = COLORS.brass
  ctx.font = `600 34px ${SERIF}`
  const driftTag = weekly.persona.drifted ? '（已漂移）' : weekly.persona.comparable ? '（稳定）' : ''
  ctx.fillText(`${weekly.persona.recent.name}${driftTag}`, pad, y)

  y += 34
  ctx.fillStyle = COLORS.ink
  ctx.font = `400 22px ${SERIF}`
  const driftText = weekly.persona.comparable
    ? weekly.persona.drifted
      ? `七天前是「${weekly.persona.older.name}」，现在是「${weekly.persona.recent.name}」。人格没崩，只是换了方向。`
      : `和七天前一样，仍是「${weekly.persona.recent.name}」。这不是情绪，是习惯。`
    : '样本不足 3 次，暂时无法判断人格是否漂移。'
  wrapLines(ctx, driftText, innerW)
    .slice(0, 2)
    .forEach((line, i) => ctx.fillText(line, pad, y + i * 32))

  y += 2 * 32 + 26
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.beginPath()
  ctx.moveTo(pad, y)
  ctx.lineTo(W - pad, y)
  ctx.stroke()

  y += 38
  ctx.fillStyle = COLORS.ink
  ctx.font = `400 24px ${SERIF}`
  const verdictLines = wrapLines(ctx, weeklyVerdictText(weekly), innerW).slice(0, 2)
  verdictLines.forEach((line, i) => ctx.fillText(line, pad, y + i * 34))

  const footY = H - 92
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, footY - 40)
  ctx.lineTo(W - pad, footY - 40)
  ctx.stroke()

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 21px ${SANS}`
  ctx.fillText('今天吃什么哲学 · 近七日饮食报告', pad, footY)
  ctx.fillText(weekly.label, pad, footY + 28)

  stamp(ctx, W - 128, footY - 22)

  return canvas
}

/** 独立引入，避免 share.js 与 copy.js 之间出现循环依赖 */
function weeklyVerdictText(weekly) {
  const avg = weekly.avgIndex
  if (avg === null) return '近七天没有诊断记录。空白本身也是一种症状。'
  if (avg <= 20) return '这七天你基本没被生活伤到，是难得的顺风期。'
  if (avg <= 45) return '情绪有小幅波动，整体仍在可控范围。保持观察即可。'
  if (avg <= 72) return '被辜负的次数偏多，食物承担了过多的情绪工作。'
  return '这周你几乎天天在补偿自己。先睡一觉，再谈别的。'
}

export function downloadWeeklyImage(weekly) {
  return saveCanvas(renderWeeklyCanvas(weekly), `周报-${weekly.from}-${weekly.to}.png`)
}

/** 一桌人合诊的分享图 */
export function renderTableCanvas(result, mealInfo) {
  const W = 750
  const H = 1240
  const canvas = document.createElement('canvas')
  const scale = 2
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  const pad = 52
  const innerW = W - pad * 2

  paintPaper(ctx, W, H)

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 22px ${SANS}`
  ctx.fillText('TABLE CONSULTATION ／ 一桌人', pad, 96)

  ctx.fillStyle = COLORS.ink
  ctx.font = `600 56px ${SERIF}`
  ctx.fillText('这桌人适合吃', pad, 172)

  ctx.textAlign = 'right'
  ctx.font = `400 21px ${SANS}`
  ctx.fillStyle = COLORS.soft
  ctx.fillText(`${result.people} 人合诊`, W - pad, 138)
  ctx.fillText(mealInfo ? mealInfo.label : '', W - pad, 168)
  ctx.textAlign = 'left'

  ctx.strokeStyle = COLORS.ink
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, 210)
  ctx.lineTo(W - pad, 210)
  ctx.stroke()

  const colW = innerW / 3
  const statCell = (i, label, value) => {
    const x = pad + colW * i
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 19px ${SANS}`
    ctx.fillText(label, x, 258)
    ctx.fillStyle = COLORS.ink
    // 坐标这类长文本收到列宽以内，和右边那列的价格留出明确间距
    fitText(ctx, value, colW - 44, 40)
    ctx.fillText(value, x, 304)
  }
  statCell(0, '合并指数', String(result.profile.index))
  statCell(1, '合并坐标', axisPosition(result.profile.x))
  statCell(2, '人均实际', `¥${result.perHead}`)

  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, 334)
  ctx.lineTo(W - pad, 334)
  ctx.stroke()

  ctx.fillStyle = COLORS.chili
  ctx.font = `600 32px ${SERIF}`
  ctx.fillText('全桌合计的这张处方', pad, 382)

  ctx.fillStyle = COLORS.ink
  ctx.font = `400 22px ${SERIF}`
  const verdictText = `人均按最紧的 ¥${result.profile.budgetMax} 算，这桌合计 ¥${result.totalPrice}；主食 ${result.stapleTarget} 份、菜 ${result.dishTarget} 份、汤 1 份。`
  wrapLines(ctx, verdictText, innerW)
    .slice(0, 2)
    .forEach((line, i) => ctx.fillText(line, pad, 420 + i * 30))

  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.beginPath()
  ctx.moveTo(pad, 480)
  ctx.lineTo(W - pad, 480)
  ctx.stroke()

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 20px ${SANS}`
  ctx.fillText('这 一 桌', pad, 516)

  let y = 560
  result.picks.forEach((dish) => {
    const priceText = `¥${dish.price}`
    ctx.fillStyle = COLORS.ink
    ctx.font = `400 30px ${SANS}`
    ctx.fillText(dish.emoji, pad, y)
    ctx.font = `400 19px ${SANS}`
    const priceW = ctx.measureText(priceText).width
    ctx.fillStyle = COLORS.ink
    fitText(ctx, dish.name, W - pad - priceW - 24 - (pad + 52), 30, '600')
    ctx.fillText(dish.name, pad + 52, y)
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 19px ${SANS}`
    ctx.fillText(dish.role === 'staple' ? '主食' : dish.role === 'soup' || dish.role === 'drink' ? '汤饮' : '菜', pad + 52, y + 22)
    ctx.textAlign = 'right'
    ctx.fillText(priceText, W - pad, y)
    ctx.textAlign = 'left'
    y += 58
  })

  const footY = H - 92
  ctx.strokeStyle = 'rgba(27,25,23,0.2)'
  ctx.beginPath()
  ctx.moveTo(pad, footY - 40)
  ctx.lineTo(W - pad, footY - 40)
  ctx.stroke()

  ctx.fillStyle = COLORS.soft
  ctx.font = `400 21px ${SANS}`
  ctx.fillText('今天吃什么哲学 · 一桌人合诊', pad, footY)
  ctx.fillText(`${result.people} 人 · 预算取最紧的那个`, pad, footY + 28)

  stamp(ctx, W - 128, footY - 22)

  return canvas
}

export function downloadTableImage(result, mealInfo) {
  return saveCanvas(renderTableCanvas(result, mealInfo), `一桌人-${result.people}人.png`)
}
