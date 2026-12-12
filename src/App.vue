<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import HomeScreen from './components/HomeScreen.vue'
import QuizScreen from './components/QuizScreen.vue'
import AnalyzingScreen from './components/AnalyzingScreen.vue'
import ResultScreen from './components/ResultScreen.vue'
import PersonaScreen from './components/PersonaScreen.vue'
import CalendarScreen from './components/CalendarScreen.vue'
import WeeklyScreen from './components/WeeklyScreen.vue'
import TableScreen from './components/TableScreen.vue'
import { buildResult, rerollResult } from './lib/engine'
import { computePersona } from './lib/persona'
import { computeStreak } from './lib/streak'
import { dayKey } from './lib/day'
import { payloadFromHash, resultFromPayload } from './lib/link'
import { detectMeal, describeMeal, MEALS } from './lib/meal'
import {
  addMakeup,
  addRecord,
  addRejected,
  clearHistory,
  clearMakeup,
  loadHistory,
  loadMakeup,
  loadRejected,
  recentDishIds
} from './lib/storage'

const screen = ref('home')
const history = ref([])
const rejected = ref([])
const makeups = ref([])
const seenIds = ref([])
const result = ref(null)
const quizKey = ref(0)
const personaInfo = computed(() => computePersona(history.value))
const streakInfo = computed(() => computeStreak(history.value, { makeups: makeups.value }))

const now = ref(new Date())
const mealOverride = ref(null)
const autoMeal = computed(() => detectMeal(now.value))
const currentMeal = computed(() => mealOverride.value || autoMeal.value)
const isMealAuto = computed(() => !mealOverride.value)
const mealInfo = computed(() => describeMeal(currentMeal.value, now.value, isMealAuto.value))
let clockTimer = 0

onMounted(() => {
  history.value = loadHistory()
  rejected.value = loadRejected()
  makeups.value = loadMakeup()
  clockTimer = window.setInterval(() => (now.value = new Date()), 60 * 1000)
  openSharedResult()
  // 同一标签页里粘贴新链接时只改 hash，不会重新挂载
  window.addEventListener('hashchange', openSharedResult)
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
  window.removeEventListener('hashchange', openSharedResult)
})

watch(screen, () => {
  window.scrollTo(0, 0)
})

function setMeal(meal) {
  mealOverride.value = meal
}

function resetMeal() {
  mealOverride.value = null
}

/** 朋友发来的链接：重放同一份诊断，但不写入本地历史 */
function openSharedResult() {
  const payload = payloadFromHash(window.location.hash)
  if (!payload) return
  const shared = resultFromPayload(payload)
  if (!shared) return
  shared.mealInfo = describeMeal(shared.meal, new Date(shared.createdAt), false)
  result.value = shared
  screen.value = 'result'
}

function clearShareHash() {
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

function handleComplete(answers) {
  const at = new Date()
  seenIds.value = []
  const built = buildResult(answers, at, currentMeal.value, {
    historyIds: recentDishIds(history.value),
    rejectedIds: rejected.value
  })
  built.mealInfo = describeMeal(currentMeal.value, at, isMealAuto.value)
  result.value = built
  screen.value = 'analyzing'
}

function handleAnalyzed() {
  const r = result.value
  if (!r) return
  const record = {
    id: r.report.number,
    ts: r.createdAt,
    day: dayKey(new Date(r.createdAt)),
    x: r.profile.x,
    index: r.profile.index,
    band: r.profile.band,
    segment: r.profile.segment,
    price: r.totalPrice,
    kcal: r.totalKcal,
    dishes: r.picks.map((d) => ({ id: d.id, name: d.name, emoji: d.emoji })),
    meal: r.meal,
    mealLabel: r.mealInfo ? r.mealInfo.label : '',
    needId: r.profile.needId,
    betrayalId: r.profile.betrayalId,
    budgetId: r.profile.budgetId
  }
  history.value = addRecord(record)
  screen.value = 'result'
}

function restart() {
  clearShareHash()
  quizKey.value += 1
  screen.value = 'quiz'
}

/** 在同一组答案、餐次、预算下重新抽一餐；传出的菜不参与下一次抽取 */
function rerollWith(rejectedIds) {
  const current = result.value
  if (!current) return
  const nextSeen = Array.from(new Set([...seenIds.value, ...current.picks.map((d) => d.id)]))
  result.value = rerollResult(current, {
    roll: (current.roll || 0) + 1,
    historyIds: recentDishIds(history.value),
    rejectedIds,
    seenIds: nextSeen,
    now: new Date()
  })
  seenIds.value = nextSeen
}

function handleReroll() {
  rerollWith(rejected.value)
}

function handleReject(dish) {
  if (!dish || !dish.id) return
  rejected.value = addRejected(dish.id)
  rerollWith(rejected.value)
}

function goHome() {
  clearShareHash()
  screen.value = 'home'
}

function openPersona() {
  screen.value = 'persona'
}

function openCalendar() {
  screen.value = 'calendar'
}

function openWeekly() {
  screen.value = 'weekly'
}

function openTable() {
  screen.value = 'table'
}

function handleMakeup(day) {
  makeups.value = addMakeup(day)
}

function handleClear() {
  history.value = clearHistory()
  makeups.value = clearMakeup()
  result.value = null
}
</script>

<template>
  <div class="min-h-dvh w-full paper-bg">
    <div class="mx-auto w-full max-w-[480px]">
      <Transition name="screen" mode="out-in">
        <HomeScreen
          v-if="screen === 'home'"
          key="home"
          :count="history.length"
          :persona="personaInfo.persona"
          :meal="currentMeal"
          :meal-info="mealInfo"
          :is-auto="isMealAuto"
          :meals="MEALS"
          :streak-days="streakInfo.days"
          @start="restart"
          @open-persona="openPersona"
          @open-calendar="openCalendar"
          @open-weekly="openWeekly"
          @open-table="openTable"
          @set-meal="setMeal"
          @reset-meal="resetMeal"
        />

        <QuizScreen v-else-if="screen === 'quiz'" :key="'quiz-' + quizKey" @complete="handleComplete" @back="goHome" />

        <AnalyzingScreen v-else-if="screen === 'analyzing'" key="analyzing" @done="handleAnalyzed" />

        <ResultScreen
          v-else-if="screen === 'result' && result"
          key="result"
          :result="result"
          :persona="personaInfo.persona"
          :history-count="history.length"
          :history="history"
          @again="restart"
          @reroll="handleReroll"
          @reject="handleReject"
          @open-persona="openPersona"
          @home="goHome"
        />

        <PersonaScreen
          v-else-if="screen === 'persona'"
          key="persona"
          :history="history"
          :persona-stat="personaInfo"
          @back="screen = result ? 'result' : 'home'"
          @start="restart"
          @clear="handleClear"
        />

        <CalendarScreen
          v-else-if="screen === 'calendar'"
          key="calendar"
          :history="history"
          :makeups="makeups"
          @back="screen = 'home'"
          @start="restart"
          @makeup="handleMakeup"
        />

        <WeeklyScreen v-else-if="screen === 'weekly'" key="weekly" :history="history" @back="screen = 'home'" @start="restart" />

        <TableScreen
          v-else-if="screen === 'table'"
          key="table"
          :meal="currentMeal"
          :meal-info="mealInfo"
          @back="goHome"
        />
      </Transition>
    </div>
  </div>
</template>
