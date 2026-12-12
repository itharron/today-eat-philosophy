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

async function loadEngine() {
  const outfile = join(outDir, 'engine.bundle.mjs')
  await build({
    entryPoints: [join(ROOT, 'src/lib/engine.js')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'silent'
  })
  return import(pathToFileURL(outfile).href)
}

const { buildResult, rerollResult, ROLE_ORDER } = await loadEngine()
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

await rm(outDir, { recursive: true, force: true })

console.log('抽菜逻辑验证通过')
report.forEach((line) => console.log(line))
