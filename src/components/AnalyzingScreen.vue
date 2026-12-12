<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ANALYZING_LINES } from '../data/copy'
import DISHES from '../data/dishes.json'

const emit = defineEmits(['done'])
const lineIndex = ref(0)
const lines = computed(() => ANALYZING_LINES.map((l) => l.replace('{count}', DISHES.length)))
let intervalId = 0
let timerId = 0

onMounted(() => {
  intervalId = window.setInterval(() => {
    lineIndex.value = (lineIndex.value + 1) % lines.value.length
  }, 520)
  timerId = window.setTimeout(() => emit('done'), 2100)
})

onBeforeUnmount(() => {
  window.clearInterval(intervalId)
  window.clearTimeout(timerId)
})
</script>

<template>
  <section class="flex min-h-dvh flex-col items-center justify-center px-8">
    <div class="relative h-44 w-44">
      <div class="absolute inset-0 rounded-full border border-dashed border-ink/25 animate-[spin_10s_linear_infinite]" />
      <div class="absolute inset-4 rounded-full border border-chili/30 anim-breathe" />
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <span class="font-serif-cn text-[46px] leading-none text-chili">诊</span>
        <span class="mt-2 text-[8px] tracking-[0.34em] text-ink-faint">IN SESSION</span>
      </div>
    </div>

    <p class="mt-10 font-serif-cn text-[17px] text-ink">正在为你写诊断书</p>
    <p class="mt-3 h-6 text-center text-[12px] text-ink-faint">{{ lines[lineIndex] }}</p>

    <div class="mt-6 flex gap-2">
      <span
        v-for="i in 3"
        :key="i"
        class="h-1.5 w-1.5 rounded-full bg-chili"
        :style="{ animation: `dotPulse 1.2s ease-in-out ${i * 0.16}s infinite` }"
      />
    </div>

    <p class="absolute bottom-10 px-10 text-center text-[10px] leading-5 text-ink-faint/80">
      本诊断约耗时 2 秒。比你想通这件事快得多。
    </p>
  </section>
</template>
