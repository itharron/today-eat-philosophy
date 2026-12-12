/**
 * 抽菜逻辑断言：换一批不重复、历史/否掉参与排除、放宽必须有提示、搭配规则不被破坏。
 * 运行：npm run verify
 */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(import.meta.dirname, '..')
const outDir = await mkdtemp(join(tmpdir(), 'teph-verify-'))

async function loadLib(name) {
  const outfile = join(outDir, `${name}.bundle.mjs`)
  await build({
    entryPoints: [join(ROOT, `src/lib/${name}.js`)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'silent'
  })
  return import(pathToFileURL(outfile).href)
}

const { buildResult, rerollResult, ROLE_ORDER, computeProfile } = await loadLib('engine')
const { buildMonthCalendar } = await loadLib('calendar')
const { computeStreak, streakTitle } = await loadLib('streak')
const { buildWeekly } = await loadLib('weekly')
const link = await loadLib('link')
const table = await loadLib('table')
const { RELAX_NOTICES } = await import(pathToFileURL(join(ROOT, 'src/data/copy.js')).href)

// 简易 localStorage，用来验证「不想吃」的跨刷新持久化
const memory = new Map()
globalThis.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key)
}
const { addRejected, loadRejected, recentDishIds, clearRejected } = await import(
  pathToFileURL(join(ROOT, 'src/lib/storage.js')).href
)

const BUDGET_MAX = { cheap: 20, normal: 42, decent: 92, splurge: 999 }
const NEED_VALUE = { 'hold-me': 1, soft: 0.55, 'gentle-win': 0.08, win: -0.92 }

function answersFor(needId, betrayal, budgetId) {
  return {
    betrayal: { id: betrayal[0], value: betrayal[1] },
    need: { id: needId, value: NEED_VALUE[needId] },
    budget: { id: budgetId, worth: budgetId === 'cheap' ? 0.12 : budgetId === 'normal' ? 0.38 : budgetId === 'decent' ? 0.66 : 0.95, max: BUDGET_MAX[budgetId] }
  }
}

/** 检查一餐的结构 / 预算 / 主料 / 餐次，并返回菜 id */
function checkMeal(result, { meal, budgetMax, label }) {
  const { picks, totalPrice } = result
  assert.ok(picks.length >= 2, `${label}：至少要配出两份菜`)
  const carbCount = picks.filter((d) => d.stapleType).length
  assert.ok(carbCount <= 1, `${label}：碳水最多一份，实际 ${carbCount}`)
  const ingredients = picks.map((d) => d.mainIngredient)
  assert.equal(new Set(ingredients).size, ingredients.length, `${label}：主料重复 ${ingredients.join('/')}`)
  assert.ok(totalPrice <= budgetMax, `${label}：总价 ${totalPrice} 超出预算 ${budgetMax}`)
  assert.equal(
    totalPrice,
    picks.reduce((sum, d) => sum + d.price, 0),
    `${label}：总价与明细不一致`
  )
  const roles = picks.map((d) => d.role)
  roles.forEach((role) => assert.ok(role in ROLE_ORDER, `${label}：未知结构 ${role}`))
  const sorted = [...roles].sort((a, b) => ROLE_ORDER[a] - ROLE_ORDER[b])
  assert.deepEqual(roles, sorted, `${label}：结构未按主食/主菜/配菜/汤饮分层`)
  picks.forEach((d) => assert.ok(d.meals.includes(meal), `${label}：${d.name} 不属于 ${meal}`))
  return picks.map((d) => d.id)
}

const report = []
const record = (name, detail) => report.push(`  ✓ ${name}：${detail}`)

/* 1. 晚餐 92 元池：连续换 20 批，不许出现重复菜，也不许放宽 */
{
  const answers = answersFor('hold-me', ['yes', 68], 'decent')
  const now = new Date('2026-12-12T19:10:00+08:00')
  let current = buildResult(answers, now, 'dinner')
  const seen = []
  const relaxed = []
  let batches = 0

  const firstIds = checkMeal(current, { meal: 'dinner', budgetMax: 92, label: '晚餐首批' })
  seen.push(...firstIds)

  for (let i = 1; i <= 20; i++) {
    const next = rerollResult(current, { roll: i, historyIds: [], rejectedIds: [], seenIds: [...new Set(seen)] })
    const ids = checkMeal(next, { meal: 'dinner', budgetMax: 92, label: `晚餐第 ${i} 次换一批` })
    assert.equal(next.profile.index, current.profile.index, `第 ${i} 次换一批改变了被辜负指数`)
    assert.equal(next.profile.x, current.profile.x, `第 ${i} 次换一批改变了坐标`)
    assert.equal(next.meal, 'dinner', `第 ${i} 次换一批改变了餐次`)

    if (next.relaxed) {
      relaxed.push(i)
      assert.ok(RELAX_NOTICES[next.relaxed], `第 ${i} 次放宽缺少提示文案（${next.relaxed}）`)
    } else {
      assert.equal(next.repeated, false, `第 ${i} 次换一批与上一套完全相同`)
      ids.forEach((id) => assert.ok(!seen.includes(id), `第 ${i} 次换一批重复推荐了 ${id}`))
    }
    seen.push(...ids)
    batches += 1
    current = next
  }

  assert.equal(relaxed.length, 0, `晚餐 92 元池不应放宽，实际放宽批次：${relaxed.join(',')}`)
  record('晚餐连续换 20 批无重复', `${batches} 批 / ${new Set(seen).size} 道菜，0 次放宽`)
}

/* 2. 最近 10 次历史里的菜优先排除 */
{
  const answers = answersFor('soft', ['slight', 38], 'decent')
  const base = buildResult(answers, new Date('2026-12-12T19:20:00+08:00'), 'dinner')
  const historyIds = recentDishIds([{ dishes: base.picks.map((d) => ({ id: d.id })) }])
  assert.equal(historyIds.length, base.picks.length, '历史记录未能提取菜 id')

  const next = buildResult(answers, new Date('2026-12-12T19:21:00+08:00'), 'dinner', { historyIds })
  const ids = checkMeal(next, { meal: 'dinner', budgetMax: 92, label: '历史去重' })
  assert.equal(next.relaxed, null, '晚餐 92 元池排除历史后不应放宽')
  historyIds.forEach((id) => assert.ok(!ids.includes(id), `吃过的菜仍被推荐：${id}`))
  record('历史参与去重', `排除 ${historyIds.length} 道历史菜后仍配出 ${ids.length} 道`)
}

/* 3. 被否掉的菜不再出现；localStorage 持久化并去重 */
{
  clearRejected()
  const answers = answersFor('gentle-win', ['yes', 68], 'decent')
  const base = buildResult(answers, new Date('2026-12-12T19:30:00+08:00'), 'dinner')
  const rejected = base.picks.map((d) => d.id)
  rejected.forEach((id) => addRejected(id))
  addRejected(rejected[0])
  const stored = loadRejected()
  assert.equal(stored.length, rejected.length, '「不想吃」记录没有去重')
  assert.deepEqual(new Set(stored), new Set(rejected), '「不想吃」记录内容不一致')

  let current = base
  const seen = []
  for (let i = 1; i <= 6; i++) {
    const next = rerollResult(current, {
      roll: i,
      historyIds: [],
      rejectedIds: stored,
      seenIds: [...new Set(seen)]
    })
    const ids = checkMeal(next, { meal: 'dinner', budgetMax: 92, label: `否掉后第 ${i} 次换一批` })
    assert.equal(next.relaxed, null, `否掉 ${rejected.length} 道后不应放宽（第 ${i} 次）`)
    rejected.forEach((id) => assert.ok(!ids.includes(id), `已否掉的菜再次出现：${id}`))
    seen.push(...ids)
    current = next
  }
  clearRejected()
  record('否掉的菜不再出现', `排除 ${rejected.length} 道后连续 6 批均未复现，localStorage 已去重`)
}

/* 4. 晚餐 20 元小池子：排除到配不出时逐级放宽，且必须有提示 */
{
  const dishes = JSON.parse(await readFile(join(ROOT, 'src/data/dishes.json'), 'utf8'))
  const dinnerCheapIds = dishes
    .filter((d) => d.meals.includes('dinner') && d.price <= BUDGET_MAX.cheap)
    .map((d) => d.id)
  const cheapAnswers = answersFor('win', ['crushed', 96], 'cheap')
  const tightened = buildResult(cheapAnswers, new Date('2026-12-12T19:41:00+08:00'), 'dinner', {
    rejectedIds: dinnerCheapIds
  })
  checkMeal(tightened, { meal: 'dinner', budgetMax: 20, label: '放宽后晚餐 20 元' })
  assert.equal(tightened.relaxed, 'all', `候选被排除完时应放宽到 all，实际 ${tightened.relaxed}`)
  assert.ok(RELAX_NOTICES[tightened.relaxed], '放宽时必须有提示文案')
  record('候选不足时放宽', `否掉晚餐 20 元池全部 ${dinnerCheapIds.length} 道后 relaxed=${tightened.relaxed}`)
}

/* 4b. 晚餐 20 元只有一种可行组合时，要明确告知「再换也是同一套」 */
{
  const cheapAnswers = answersFor('hold-me', ['no', 8], 'cheap')
  const base = buildResult(cheapAnswers, new Date('2026-12-12T19:45:00+08:00'), 'dinner')
  const next = rerollResult(base, { roll: 1 })
  checkMeal(next, { meal: 'dinner', budgetMax: 20, label: '晚餐 20 元换一批' })
  assert.equal(next.relaxed, 'all', '晚餐 20 元只剩一套时应标记放宽')
  assert.equal(next.repeated, true, '晚餐 20 元只剩一套时应标记 repeated')
  assert.ok(RELAX_NOTICES.exhausted, '候选用尽时必须有提示文案')
  record('候选用尽时提示', `relaxed=${next.relaxed} repeated=${next.repeated}`)
}

/* 5. 全组合搭配规则回归：餐次 × 预算 × 情绪组合 */
{
  let cases = 0
  for (const needId of Object.keys(NEED_VALUE)) {
    for (const betrayal of [['no', 8], ['slight', 38], ['yes', 68], ['crushed', 96]]) {
      for (const budgetId of Object.keys(BUDGET_MAX)) {
        for (const meal of ['breakfast', 'lunch', 'dinner', 'snack']) {
          const answers = answersFor(needId, betrayal, budgetId)
          const result = buildResult(answers, new Date('2026-12-12T12:00:00+08:00'), meal)
          checkMeal(result, { meal, budgetMax: BUDGET_MAX[budgetId], label: `${meal}/${budgetId}/${needId}` })
          cases += 1
        }
      }
    }
  }
  record('搭配规则全组合回归', `${cases} 组全部满足：碳水≤1、主料不重复、总价≤预算、结构分层`)
}

/* ——— 以下为时间维度：日历聚合 / 连续天数 / 周报 ——— */

const at = (day, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+08:00`)
const rec = (day, index, price, x = -0.3) => ({
  id: `R-${day}-${index}-${price}`,
  ts: at(day).getTime(),
  day,
  index,
  price,
  x,
  band: Math.abs(x) <= 0.2 ? 'middle' : x < 0 ? 'hot' : 'green',
  dishes: [{ id: 'd1', name: '测试菜', emoji: '🍚' }],
  meal: 'dinner',
  mealLabel: '晚餐'
})

/* 6. 日历聚合：同日多条取平均、色阶、空白与未来格 */
{
  const today = at('2026-12-12')
  const history = [
    rec('2026-12-01', 10, 20),
    rec('2026-12-01', 30, 40),
    rec('2026-12-08', 80, 60),
    rec('2026-12-12', 55, 80)
  ]
  const cal = buildMonthCalendar(history, { today, year: 2026, month: 12 })
  const cells = cal.weeks.flat()
  const byDay = (day) => cells.find((c) => c.day === day && c.inMonth)

  assert.equal(cells.length % 7, 0, '月视图行数必须能被 7 整除')
  assert.equal(cells.filter((c) => c.inMonth).length, 31, '12 月应有 31 个格子')
  assert.equal(cal.weeks[0][0].day, '2026-11-30', '2026-12-01 是周二，首格应为上月最后一天')
  assert.equal(cal.weeks[0][0].inMonth, false, '跨月格必须标记 inMonth=false')

  assert.equal(byDay('2026-12-01').index, 20, '同日多条记录的指数应取平均')
  assert.equal(byDay('2026-12-01').count, 2, '同日记录条数不对')
  assert.equal(byDay('2026-12-01').level, 1, '指数 20 应落在最浅一档')
  assert.equal(byDay('2026-12-08').level, 4, '指数 80 应落在最深一档')
  assert.equal(byDay('2026-12-12').level, 3, '指数 55 应落在第三档')
  assert.equal(byDay('2026-12-12').isToday, true, '今天应被标记')
  assert.equal(byDay('2026-12-05').count, 0, '空白日子不应有记录')
  assert.equal(byDay('2026-12-05').level, 0, '空白日子应为 level 0')
  assert.equal(byDay('2026-12-20').isFuture, true, '未来日子应被标记')

  assert.equal(cal.stats.recordedDays, 3, '有记录的天数应为 3')
  assert.equal(cal.stats.blankDays, 9, '1–12 号中应有 9 个空白日子')
  assert.equal(cal.stats.totalRecords, 4, '记录总数应为 4')
  assert.equal(cal.stats.peak.index, 80, '本月峰值指数应为 80')
  record('日历聚合', `31 格 / ${cal.stats.recordedDays} 天有记录 / 空白 ${cal.stats.blankDays} 天 / 峰值 ${cal.stats.peak.index}`)
}

/* 7. streak 边界：今天未诊断、断一天可补、断两天不可补、称号档位 */
{
  const base = [rec('2026-12-08', 40, 30), rec('2026-12-09', 40, 30), rec('2026-12-10', 40, 30)]

  const pending = computeStreak(base, { today: at('2026-12-11') })
  assert.equal(pending.days, 3, '今天还没诊断时，应保留到昨天的连击')
  assert.equal(pending.activeToday, false, '今天未诊断应标记 activeToday=false')

  const broken = computeStreak(base, { today: at('2026-12-12') })
  assert.equal(broken.days, 0, '断一天后连击应归零')
  assert.equal(broken.canMakeup, true, '断一天应允许补诊一次')
  assert.equal(broken.makeupDay, '2026-12-11', '补诊目标应为缺口那天')
  assert.equal(broken.afterMakeup, 4, '补诊后应为 4 天')

  const patched = computeStreak(base, { today: at('2026-12-12'), makeups: ['2026-12-11'] })
  assert.equal(patched.days, 4, '补诊后连击应接上')
  assert.equal(patched.usedMakeup, 1, '补诊状态应被记录')
  assert.equal(patched.canMakeup, false, '补诊用完后不应再允许补诊')

  const twoGap = computeStreak([rec('2026-12-08', 40, 30)], { today: at('2026-12-12') })
  assert.equal(twoGap.days, 0, '断两天时连击为 0')
  assert.equal(twoGap.canMakeup, false, '断两天无法用一次补诊接上')

  const full = computeStreak(
    ['2026-12-12', '2026-12-11', '2026-12-10'].map((d) => rec(d, 40, 30)),
    { today: at('2026-12-12') }
  )
  assert.equal(full.days, 3, '连续三天应计 3 天')
  assert.equal(full.activeToday, true, '今天已诊断')
  assert.equal(full.title.name, '三日诊者', '3 天应获得「三日诊者」')

  assert.equal(streakTitle(2), null, '2 天还没有称号')
  assert.equal(streakTitle(7).name, '一周信徒', '7 天应获得「一周信徒」')
  assert.equal(streakTitle(29).name, '一周信徒', '29 天仍是「一周信徒」')
  assert.equal(streakTitle(30).name, '月度病号', '30 天应获得「月度病号」')
  record('连续天数边界', `今天未诊断保留 3 天 / 断一天补成 ${patched.days} 天 / 断两天不可补 / 称号 3-7-30 正常`)
}

/* 8. 周报：七日窗口、放纵率阈值、平均客单价、人格漂移 */
{
  const history = [
    rec('2026-12-06', 30, 20, 0.8),
    rec('2026-12-07', 70, 40, 0.8),
    rec('2026-12-11', 90, 60, 0.8),
    rec('2026-12-12', 66, 80, 0.8),
    rec('2026-11-20', 80, 30, -0.9),
    rec('2026-11-21', 80, 30, -0.9),
    rec('2026-11-22', 80, 30, -0.9)
  ]
  const week = buildWeekly(history, { today: at('2026-12-12') })

  assert.equal(week.days.length, 7, '周报应覆盖 7 天')
  assert.equal(week.days[0].day, '2026-12-06', '窗口起点应为 6 天前')
  assert.equal(week.days[6].day, '2026-12-12', '窗口终点应为今天')
  assert.equal(week.days[2].index, null, '12-08 无记录应为 null')
  assert.equal(week.count, 4, '窗口内记录数应为 4')
  assert.equal(week.avgIndex, 64, `平均指数应为 64，实际 ${week.avgIndex}`)
  assert.equal(week.indulgenceRate, 75, `放纵率应为 75%（指数 ≥60），实际 ${week.indulgenceRate}%`)
  assert.equal(week.avgPrice, 50, `平均客单价应为 50，实际 ${week.avgPrice}`)
  assert.equal(week.peak.index, 90, '最高的一天应为 90')
  assert.equal(week.persona.comparable, true, '两侧样本都 ≥3 时应可比较')
  assert.equal(week.persona.drifted, true, '人格从补偿型变成克制型应标记漂移')
  assert.notEqual(week.persona.recent.id, week.persona.older.id, '漂移时两侧人格必须不同')

  const empty = buildWeekly([], { today: at('2026-12-12') })
  assert.equal(empty.avgIndex, null, '空历史平均指数应为 null')
  assert.equal(empty.indulgenceRate, null, '空历史放纵率应为 null')
  assert.equal(empty.persona.comparable, false, '空历史不应判定人格漂移')
  record('周报聚合', `均指 ${week.avgIndex} / 放纵率 ${week.indulgenceRate}% / 均价 ¥${week.avgPrice} / 漂移 ${week.persona.drifted}`)
}

/* ——— 以下为社交维度：可复现链接 / 一桌人合并 ——— */

/* 9. 结果链接往返：朋友点开必须看到完全相同的一份 */
{
  const needs = ['hold-me', 'soft', 'gentle-win', 'win']
  const betrayals = [
    ['no', 8],
    ['slight', 38],
    ['yes', 68],
    ['crushed', 96]
  ]
  const budgets = ['cheap', 'normal', 'decent', 'splurge']
  const meals = ['breakfast', 'lunch', 'dinner', 'snack']
  let cases = 0

  for (const need of needs) {
    for (const betrayal of betrayals) {
      for (const budget of budgets) {
        for (const meal of meals) {
          const at = new Date('2026-12-12T19:10:00+08:00')
          const original = buildResult(answersFor(need, betrayal, budget), at, meal)
          const payload = link.encodePayload(original)
          const replay = link.resultFromPayload(payload)

          assert.ok(payload.startsWith('v1.'), `链接载荷格式不对：${payload}`)
          assert.ok(replay, `${meal}/${need}/${budget}：链接无法重放`)
          assert.equal(replay.profile.index, original.profile.index, '重放后被辜负指数变了')
          assert.equal(replay.profile.x, original.profile.x, '重放后坐标变了')
          assert.equal(replay.meal, meal, '重放后餐次变了')
          assert.equal(replay.createdAt, original.createdAt, '重放后时间戳变了')
          assert.equal(replay.report.number, original.report.number, '重放后诊断书编号变了')
          assert.deepEqual(
            replay.picks.map((d) => d.id),
            original.picks.map((d) => d.id),
            '重放后处方不同'
          )
          assert.equal(replay.friend, true, '重放结果应标记为朋友的诊断')
          cases += 1
        }
      }
    }
  }

  assert.equal(link.decodePayload('garbage'), null, '垃圾载荷必须被拒绝')
  assert.equal(link.decodePayload('v2.0000.1.1'), null, '版本不符必须被拒绝')
  assert.equal(link.decodePayload('v1.9999.1.1'), null, '越界选项必须被拒绝')
  assert.equal(link.decodePayload('v1.00zz.1.1'), null, '非数字选项必须被拒绝')

  const base = buildResult(answersFor('hold-me', ['yes', 68], 'decent'), new Date('2026-12-12T19:10:00+08:00'), 'dinner')
  const rerolled = rerollResult(base, { roll: 1 })
  const replayReroll = link.resultFromPayload(link.encodePayload(rerolled))
  assert.deepEqual(
    replayReroll.picks.map((d) => d.id),
    rerolled.picks.map((d) => d.id),
    '换一批之后分享的必须是最新那一套'
  )

  const compare = link.compareWithHistory(rerolled.profile, [
    { ts: new Date('2026-11-01T12:00:00+08:00').getTime(), x: rerolled.profile.x + 0.01, index: rerolled.profile.index }
  ])
  assert.equal(compare.type, 'both', '同坐标同指数应给出呼应文案')
  const none = link.compareWithHistory(rerolled.profile, [])
  assert.equal(none.type, null, '无历史时不应硬凑呼应')
  assert.ok(none.line.length > 0, '无历史时也要有文案')

  record('结果链接往返', `${cases} 组答案 × 餐次全部重放一致，非法载荷已拒绝，换一批后链接跟随最新处方`)
}

/* 10. 一桌人：坐标取中位数、预算取最紧、一桌菜落在既有搭配规则内 */
{
  const median = (list) => {
    const sorted = [...list].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  const trio = [
    answersFor('hold-me', ['yes', 68], 'splurge'),
    answersFor('win', ['no', 8], 'cheap'),
    answersFor('soft', ['slight', 38], 'decent')
  ]
  const merged = table.mergeProfiles(trio)
  const expectedX = Math.round(median(trio.map((a) => computeProfile(a).x)) * 1000) / 1000
  assert.equal(merged.profile.x, expectedX, '合并坐标应取三人中位数')
  assert.equal(merged.profile.budgetMax, 20, '合并预算应取最紧的那个（¥20）')
  assert.equal(merged.members.length, 3, '成员数应为 3')

  const pair = table.mergeProfiles([trio[0], trio[1]])
  const pairX = Math.round(median([computeProfile(trio[0]).x, computeProfile(trio[1]).x]) * 1000) / 1000
  assert.equal(pair.profile.x, pairX, '偶数人时应取中间两个坐标的平均')

  let cases = 0
  for (const people of [2, 3, 4, 5, 6]) {
    for (const budget of ['cheap', 'normal', 'decent', 'splurge']) {
      for (const meal of ['breakfast', 'lunch', 'dinner', 'snack']) {
        const list = []
        for (let i = 0; i < people; i++) {
          const needs = ['hold-me', 'soft', 'gentle-win', 'win']
          const betrayal = [['no', 8], ['slight', 38], ['yes', 68], ['crushed', 96]][i % 4]
          list.push(answersFor(needs[i % 4], betrayal, budget))
        }
        const result = table.buildTableResult(list, {
          meal,
          now: new Date('2026-12-12T19:10:00+08:00')
        })
        const label = `${people}人/${budget}/${meal}`
        const { picks, totalPrice } = result
        const budgetTotal = result.profile.budgetMax * people

        assert.ok(picks.length >= people, `${label}：应至少配出 ${people} 份，实际 ${picks.length}`)
        assert.ok(totalPrice <= budgetTotal, `${label}：总价 ${totalPrice} 超出 ${budgetTotal}`)

        const carbs = picks.filter((d) => d.stapleType).length
        assert.ok(carbs <= result.stapleTarget, `${label}：碳水 ${carbs} 份超过主食位 ${result.stapleTarget}`)
        assert.ok(carbs <= people, `${label}：碳水份数不应超过人数`)

        const ingredients = picks.map((d) => d.mainIngredient)
        assert.equal(new Set(ingredients).size, ingredients.length, `${label}：主料重复 ${ingredients.join('/')}`)

        const roles = picks.map((d) => d.role)
        const sorted = [...roles].sort((a, b) => ROLE_ORDER[a] - ROLE_ORDER[b])
        assert.deepEqual(roles, sorted, `${label}：结构未按主食/主菜/配菜/汤饮分层`)
        assert.ok(roles.includes('staple'), `${label}：一桌菜里没有主食`)
        assert.ok(
          roles.includes('main') || roles.includes('side'),
          `${label}：一桌菜里没有主菜或配菜`
        )
        picks.forEach((dish) => assert.ok(dish.meals.includes(meal), `${label}：${dish.name} 不属于 ${meal}`))
        assert.equal(result.perHead, Math.round(totalPrice / people), `${label}：人均计算不一致`)
        cases += 1
      }
    }
  }
  record('一桌人合并', `${cases} 组人数 × 预算 × 餐次均满足：份数≥人数、碳水≤主食位、主料不重复、总价≤最紧预算×人数`)
}

await rm(outDir, { recursive: true, force: true })

console.log('全部验证通过')
report.forEach((line) => console.log(line))
