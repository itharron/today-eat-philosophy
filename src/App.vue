<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import HomeScreen from './components/HomeScreen.vue'
import QuizScreen from './components/QuizScreen.vue'
import AnalyzingScreen from './components/AnalyzingScreen.vue'
import ResultScreen from './components/ResultScreen.vue'
import PersonaScreen from './components/PersonaScreen.vue'
import { buildResult } from './lib/engine'
import { computePersona } from './lib/persona'
import { addRecord, clearHistory, loadHistory } from './lib/storage'

const screen = ref('home')
const history = ref([])
const result = ref(null)
const quizKey = ref(0)
const personaInfo = computed(() => computePersona(history.value))

onMounted(() => {
  history.value = loadHistory()
})

watch(screen, () => {
  window.scrollTo(0, 0)
})

function handleComplete(answers) {
  const now = new Date()
  result.value = buildResult(answers, now)
  screen.value = 'analyzing'
}

function handleAnalyzed() {
  const r = result.value
  if (!r) return
  const record = {
    id: r.report.number,
    ts: r.createdAt,
    x: r.profile.x,
    index: r.profile.index,
    band: r.profile.band,
    segment: r.profile.segment,
    price: r.totalPrice,
    kcal: r.totalKcal,
    dishes: r.picks.map((d) => ({ id: d.id, name: d.name, emoji: d.emoji })),
    needId: r.profile.needId,
    betrayalId: r.profile.betrayalId,
    budgetId: r.profile.budgetId
  }
  history.value = addRecord(record)
  screen.value = 'result'
}

function restart() {
  quizKey.value += 1
  screen.value = 'quiz'
}

function goHome() {
  screen.value = 'home'
}

function openPersona() {
  screen.value = 'persona'
}

function handleClear() {
  history.value = clearHistory()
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
          @start="restart"
          @open-persona="openPersona"
        />

        <QuizScreen v-else-if="screen === 'quiz'" :key="'quiz-' + quizKey" @complete="handleComplete" @back="goHome" />

        <AnalyzingScreen v-else-if="screen === 'analyzing'" key="analyzing" @done="handleAnalyzed" />

        <ResultScreen
          v-else-if="screen === 'result' && result"
          key="result"
          :result="result"
          :persona="personaInfo.persona"
          :history-count="history.length"
          @again="restart"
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
      </Transition>
    </div>
  </div>
</template>
