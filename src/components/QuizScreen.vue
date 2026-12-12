<script setup>
import { computed, ref } from 'vue'
import { QUESTIONS } from '../data/copy'

defineProps({
  seatLabel: { type: String, default: '' }
})

const emit = defineEmits(['complete', 'back'])

const step = ref(0)
const answers = ref({})
const selected = ref(null)
const locked = ref(false)
const letters = ['A', 'B', 'C', 'D']

const question = computed(() => QUESTIONS[step.value])
const progress = computed(() => Math.round((step.value / QUESTIONS.length) * 100))

function choose(option) {
  if (locked.value) return
  locked.value = true
  selected.value = option.id
  answers.value = { ...answers.value, [question.value.id]: option }

  window.setTimeout(() => {
    locked.value = false
    selected.value = null
    if (step.value < QUESTIONS.length - 1) {
      step.value += 1
    } else {
      emit('complete', answers.value)
    }
  }, 300)
}

function goBack() {
  if (locked.value) return
  if (step.value > 0) {
    step.value -= 1
  } else {
    emit('back')
  }
}
</script>

<template>
  <section class="flex min-h-dvh flex-col px-6 pt-6 safe-bottom">
    <!-- 顶部：返回 + 进度 -->
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center border border-ink/15 text-[13px] text-ink-soft active:bg-ink/5"
        aria-label="返回"
        @click="goBack"
      >
        ←
      </button>
      <p class="text-[10px] tracking-[0.28em] text-ink-faint">
        {{ seatLabel || question.kicker }}
      </p>
      <p class="text-[11px] tabnum text-ink-soft">{{ step + 1 }} / {{ QUESTIONS.length }}</p>
    </div>

    <div class="mt-5 h-[2px] w-full bg-ink/10">
      <div
        class="h-full bg-chili transition-all duration-500"
        :style="{ width: Math.max(progress, (step / QUESTIONS.length) * 100 + 4) + '%' }"
      />
    </div>

    <!-- 问题 -->
    <div :key="question.id" class="mt-9 anim-rise">
      <h2 class="font-serif-cn text-[30px] leading-[1.45] tracking-tight">
        {{ question.title }}
      </h2>
      <p class="mt-3 text-[12px] leading-6 text-ink-faint">{{ question.note }}</p>
    </div>

    <!-- 选项 -->
    <div class="mt-7 flex flex-1 flex-col gap-3">
      <button
        v-for="(option, i) in question.options"
        :key="option.id"
        type="button"
        class="card-option flex items-start gap-3 px-4 py-4 text-left"
        :class="
          selected === option.id
            ? 'border-ink bg-ink text-paper'
            : 'text-ink'
        "
        :style="{ animationDelay: i * 45 + 'ms' }"
        @click="choose(option)"
      >
        <span
          class="mt-0.5 font-serif-cn text-[13px]"
          :class="selected === option.id ? 'text-paper/60' : 'text-ink-faint'"
        >
          {{ letters[i] }}
        </span>

        <span class="flex-1">
          <span class="block text-[15px] leading-[1.6]">{{ option.label }}</span>
          <span
            class="mt-1.5 block text-[10px] tracking-[0.14em]"
            :class="selected === option.id ? 'text-paper/50' : 'text-ink-faint'"
          >
            {{ option.hint }}
          </span>
        </span>
      </button>
    </div>

    <p class="mt-6 pb-1 text-center text-[10px] tracking-wide text-ink-faint">
      如实回答。我们不会转告任何人，包括明天的你。
    </p>
  </section>
</template>
