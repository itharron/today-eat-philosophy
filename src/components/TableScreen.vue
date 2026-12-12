<script setup>
import { computed, ref } from 'vue'
import QuizScreen from './QuizScreen.vue'
import { ROLE_LABEL, STAPLE_LABEL, axisPosition } from '../lib/engine'
import { buildTableResult } from '../lib/table'
import { TABLE_VERDICTS } from '../data/copy'
import { downloadTableImage } from '../lib/share'

const props = defineProps({
  meal: { type: String, default: 'dinner' },
  mealInfo: { type: Object, required: true }
})

defineEmits(['back'])

const SEATS = [2, 3, 4, 5, 6]

const view = ref('setup')
const people = ref(2)
const seat = ref(0)
const answersList = ref([])
const result = ref(null)
const busy = ref(false)
const toast = ref('')
let toastTimer = 0

const verdict = computed(() =>
  result.value ? TABLE_VERDICTS[result.value.profile.segment] || TABLE_VERDICTS.middle : null
)

const roleLabel = (dish) =>
  dish.stapleType ? `${ROLE_LABEL[dish.role]} · ${STAPLE_LABEL[dish.stapleType]}` : ROLE_LABEL[dish.role]

function showToast(message) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = ''), 2400)
}

function start() {
  answersList.value = []
  seat.value = 0
  result.value = null
  view.value = 'quiz'
}

function handleComplete(answers) {
  const next = [...answersList.value, answers]
  answersList.value = next
  if (next.length < people.value) {
    seat.value += 1
    return
  }
  result.value = buildTableResult(next, { meal: props.meal })
  view.value = 'result'
}

function backToSetup() {
  view.value = 'setup'
}

async function saveImage() {
  if (busy.value || !result.value) return
  busy.value = true
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    const ok = await downloadTableImage(result.value, props.mealInfo)
    showToast(ok ? '这一桌的图已保存' : '生成失败，请重试')
  } catch {
    showToast('生成失败，请重试')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="view === 'setup'" class="min-h-dvh px-5 pt-6 pb-10">
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center border border-ink/15 text-[13px] text-ink-soft active:bg-ink/5"
        aria-label="返回"
        @click="$emit('back')"
      >
        ←
      </button>
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">一桌人决策</p>
      <span class="w-9" />
    </div>

    <article class="sheet mt-4 border hairline px-5 py-6 anim-rise">
      <p class="text-[9px] tracking-[0.26em] text-ink-faint">TABLE CONSULTATION</p>
      <h1 class="mt-2 font-serif-cn text-[30px] leading-tight">这桌人，适合吃什么</h1>
      <p class="mt-3 text-[12px] leading-6 text-ink-soft">
        2–6 人共用一部手机，轮流回答同样的三道题。诊所会把坐标取中位数、预算取最紧的那个，
        再按人数配一桌菜：主食、菜、汤都给你们算好。
      </p>

      <div class="dotted-rule my-5" />

      <p class="text-[9px] tracking-[0.22em] text-ink-faint">今天几位</p>
      <div class="mt-2 grid grid-cols-5 gap-1.5">
        <button
          v-for="n in SEATS"
          :key="n"
          type="button"
          class="border py-2.5 text-[13px] tabnum transition"
          :class="people === n ? 'border-ink bg-ink text-paper' : 'border-ink/15 text-ink-soft active:bg-ink/5'"
          @click="people = n"
        >
          {{ n }}
        </button>
      </div>

      <div class="mt-5 flex items-center justify-between border border-ink/12 px-4 py-3">
        <span class="text-[9px] tracking-[0.2em] text-ink-faint">当前餐次</span>
        <span class="font-serif-cn text-[16px]">{{ mealInfo.label }}</span>
      </div>

      <p class="mt-4 text-[10px] leading-5 text-ink-faint">
        规则：碳水最多一份主食制、主料不重复、总价不超过最紧那个人的人均预算 × 人数。
        单人模式的诊断不受影响。
      </p>
    </article>

    <button
      type="button"
      class="mt-4 w-full bg-ink py-4 font-serif-cn text-[18px] tracking-wide text-paper active:scale-[0.99]"
      @click="start"
    >
      开始轮流作答
    </button>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      答完一位递给下一位。中途退出不会保存任何内容。
    </p>
  </section>

  <QuizScreen
    v-else-if="view === 'quiz'"
    :key="seat"
    :seat-label="`第 ${seat + 1} 位 · 共 ${people} 人`"
    @complete="handleComplete"
    @back="backToSetup"
  />

  <section v-else-if="view === 'result' && result" class="min-h-dvh px-5 pt-6 pb-10">
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center border border-ink/15 text-[13px] text-ink-soft active:bg-ink/5"
        aria-label="返回首页"
        @click="$emit('back')"
      >
        ←
      </button>
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">{{ people }} 人合诊 · 结果</p>
      <span class="w-9" />
    </div>

    <article class="sheet mt-4 border hairline px-5 py-6 anim-rise">
      <p class="text-[9px] tracking-[0.26em] text-ink-faint">TABLE PRESCRIPTION</p>
      <h1 class="mt-2 font-serif-cn text-[26px] leading-tight">这桌人适合吃</h1>
      <div class="mt-1 flex items-baseline gap-2">
        <span class="font-serif-cn text-[20px] text-chili">{{ verdict.title }}</span>
      </div>
      <p class="mt-2 font-serif-cn text-[12px] leading-6 text-ink-soft">{{ verdict.text }}</p>

      <div class="dotted-rule my-4" />

      <div class="grid grid-cols-3 divide-x divide-ink/10 text-center">
        <div class="px-1">
          <p class="font-serif-cn text-[22px] leading-none tabnum">{{ result.profile.index }}</p>
          <p class="mt-1.5 text-[9px] text-ink-faint">合并指数</p>
        </div>
        <div class="px-1">
          <p class="font-serif-cn text-[13px] leading-none">{{ axisPosition(result.profile.x) }}</p>
          <p class="mt-1.5 text-[9px] text-ink-faint">合并坐标</p>
        </div>
        <div class="px-1">
          <p class="font-serif-cn text-[22px] leading-none tabnum">¥{{ result.perHead }}</p>
          <p class="mt-1.5 text-[9px] text-ink-faint">人均实际</p>
        </div>
      </div>

      <p class="mt-3 text-[9px] leading-4 text-ink-faint">
        按最紧的人均 ¥{{ result.profile.budgetMax }} × {{ people }} 人算，这桌合计 ¥{{ result.totalPrice }}；
        坐标取 {{ people }} 人坐标的中位数。
      </p>

      <div class="dotted-rule my-4" />

      <div class="flex items-center justify-between">
        <p class="text-[9px] tracking-[0.24em] text-ink-soft">这 一 桌</p>
        <p class="text-[9px] tabnum text-ink-faint">
          主食 {{ result.stapleTarget }} · 菜 {{ result.dishTarget }} · 汤 1
        </p>
      </div>

      <div v-for="dish in result.picks" :key="dish.id" class="mt-2.5 flex items-center gap-3 border border-ink/12 px-3 py-2.5">
        <span class="text-[22px]">{{ dish.emoji }}</span>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="border border-ink/20 px-1.5 py-0.5 text-[8px] tracking-[0.14em] text-ink-soft">
              {{ roleLabel(dish) }}
            </span>
            <h3 class="truncate font-serif-cn text-[15px]">{{ dish.name }}</h3>
          </div>
          <p class="mt-1 truncate text-[10px] text-ink-faint">{{ dish.flavor }} · {{ dish.kcal }} kcal</p>
        </div>
        <span class="shrink-0 text-[11px] tabnum text-ink-soft">¥{{ dish.price }}</span>
      </div>

      <div class="mt-4 bg-paper-deep/50 px-3 py-2.5">
        <p class="text-[10px] leading-5 text-ink-soft">
          合计 ¥{{ result.totalPrice }} · {{ result.totalKcal }} kcal · 最长一道约 {{ result.maxMinutes }} 分钟。
          碳水只出现在主食位，主料无一重复。
        </p>
      </div>

      <div class="mt-6 flex items-end justify-between">
        <div class="text-[9px] leading-5 text-ink-faint">
          <p>值班医师 · 一桌共诊</p>
          <p class="mt-1 max-w-[210px]">口味可以投票，预算不能投票。</p>
        </div>
        <div class="stamp flex h-[64px] w-[64px] flex-col items-center justify-center text-chili/80 anim-stamp">
          <span class="font-serif-cn text-[15px] leading-none">合诊</span>
          <span class="mt-1 text-[7px] tracking-[0.08em]">已盖章</span>
        </div>
      </div>
    </article>

    <div class="mt-4 grid grid-cols-2 gap-3">
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5 disabled:opacity-50"
        :disabled="busy"
        @click="saveImage"
      >
        {{ busy ? '生成中…' : '生成这一桌的图' }}
      </button>
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5"
        @click="start"
      >
        换一桌再诊断
      </button>
    </div>

    <button
      type="button"
      class="mt-3 w-full bg-ink py-4 font-serif-cn text-[18px] tracking-wide text-paper active:scale-[0.99]"
      @click="$emit('back')"
    >
      回到首页
    </button>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      合诊结果不写入个人历史，也不影响你的人格档案。<br />
      它只属于这一顿饭。
    </p>

    <Transition name="screen">
      <div
        v-if="toast"
        class="fixed bottom-8 left-1/2 z-50 -translate-x-1/2 bg-ink px-5 py-2.5 text-[11px] tracking-wide text-paper shadow-lg"
      >
        {{ toast }}
      </div>
    </Transition>
  </section>
</template>
