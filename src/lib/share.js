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

  // 纸张底色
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
    ctx.font = `400 34px ${SANS}`
    ctx.fillStyle = COLORS.ink
    ctx.fillText(dish.emoji, pad, y)
    ctx.font = `600 36px ${SERIF}`
    ctx.fillText(dish.name, pad + 56, y)
    ctx.fillStyle = COLORS.soft
    ctx.font = `400 21px ${SANS}`
    ctx.textAlign = 'right'
    ctx.fillText(`¥${dish.price} · ${dish.kcal}kcal`, W - pad, y - 2)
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
  ctx.save()
  ctx.translate(W - 128, footY - 22)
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

  return canvas
}

export function downloadShareImage(result, persona) {
  const canvas = renderShareCanvas(result, persona)
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `诊断书-${result.report.number}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)
      resolve(true)
    }, 'image/png')
  })
}
