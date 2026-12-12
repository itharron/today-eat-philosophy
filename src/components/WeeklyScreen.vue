<script setup>
import { computed, ref } from 'vue'
import { buildWeekly } from '../lib/weekly'
import { weeklyVerdict } from '../data/copy'
import { downloadWeeklyImage } from '../lib/share'

const props = defineProps({
  history: { type: Array, default: () => [] }
})

defineEmits(['back', 'start'])

const weekly = computed(() => buildWeekly(props.history))
const verdict = computed(() => weeklyVerdict(weekly.value.avgIndex))
const drifting = computed(() => weekly.value.persona.drifted)

const toast = ref('')
const busy = ref(false)
let toastTimer = 0

const maxBar = computed(() => {
  const list = weekly.value.days.map((d) => d.index).filter((v) => v !== null)
  return list.length ? Math.max(...list, 60) : 100
})

function barWidth(day) {
  if (day.index === null) return 0
  return Math.max(6, Math.round((day.index / maxBar.value) * 100))
}

function showToast(message) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = ''), 2200)
}

async function saveImage() {
  if (busy.value) return
  busy.value = true
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    const ok = await downloadWeeklyImage(weekly.value)
    showToast(ok ? '周报图已保存到相册或下载目录' : '生成失败，请重试')
  } catch {
    showToast('生成失败，请重试')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="min-h-dvh px-5 pt-6 pb-10">
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center border border-ink/15 text-[13px] text-ink-soft active:bg-ink/5"
        aria-label="返回"
        @click="$emit('back')"
      >
        ←
      </button>
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">近七日周报</p>
      <span class="w-9" />
    </div>

    <article class="sheet mt-4 border hairline px-5 py-6 anim-rise">
      <div class="flex items-start justify-between">
        <div>
          <h1 class="font-serif-cn text-[30px] leading-none tracking-tight">周报</h1>
          <p class="mt-2 text-[9px] tracking-[0.24em] text-ink-faint">WEEKLY DIET REPORT</p>
        </div>
        <p class="text-right text-[9px] leading-4 tabnum text-ink-faint">
          {{ weekly.label }}<br />
          {{ weekly.count }} 次诊断 · {{ weekly.activeDays }} 天
        </p>
      </div>

      <div class="dotted-rule mt-4" />

      <div v-if="weekly.count === 0" class="mt-5 border border-dashed border-ink/20 px-4 py-6 text-center">
        <p class="font-serif-cn text-[14px] text-ink-soft">近七天没有任何诊断</p>
        <p class="mt-2 text-[11px] leading-6 text-ink-faint">{{ verdict }}</p>
      </div>

      <template v-else>
        <div class="mt-5 grid grid-cols-2 gap-3">
          <div class="border border-ink/12 px-3 py-3">
            <p class="text-[9px] tracking-[0.18em] text-ink-faint">平均被辜负指数</p>
            <p class="mt-1 font-serif-cn text-[28px] leading-none tabnum text-chili">{{ weekly.avgIndex }}</p>
          </div>
          <div class="border border-ink/12 px-3 py-3">
            <p class="text-[9px] tracking-[0.18em] text-ink-faint">放纵率</p>
            <p class="mt-1 font-serif-cn text-[28px] leading-none tabnum">{{ weekly.indulgenceRate }}%</p>
            <p class="mt-1 text-[9px] text-ink-faint">指数 ≥ 60 占 {{ weekly.indulgentCount }} 次</p>
          </div>
          <div class="border border-ink/12 px-3 py-3">
            <p class="text-[9px] tracking-[0.18em] text-ink-faint">平均客单价</p>
            <p class="mt-1 font-serif-cn text-[28px] leading-none tabnum">¥{{ weekly.avgPrice }}</p>
          </div>
          <div class="border border-ink/12 px-3 py-3">
            <p class="text-[9px] tracking-[0.18em] text-ink-faint">最高的一天</p>
            <p class="mt-1 font-serif-cn text-[15px] leading-tight">
              {{ weekly.peak ? weekly.peak.day.slice(5).replace('-', '.') : '—' }}
              <span class="text-[11px] tabnum text-ink-faint">{{ weekly.peak ? weekly.peak.index : '' }}</span>
            </p>
          </div>
        </div>

        <!-- 七天条形 -->
        <div class="mt-5">
          <p class="text-[9px] tracking-[0.22em] text-ink-faint">逐日指数</p>
          <div class="mt-2 space-y-1.5">
            <div v-for="day in weekly.days" :key="day.day" class="flex items-center gap-2">
              <span class="w-8 shrink-0 text-[9px] tabnum text-ink-faint">{{ day.day.slice(5).replace('-', '.') }}</span>
              <span class="w-4 shrink-0 text-[9px] text-ink-faint">周{{ day.weekday }}</span>
              <span class="relative h-[10px] flex-1 bg-ink/8">
                <span
                  v-if="day.index !== null"
                  class="absolute inset-y-0 left-0 bg-chili/70"
                  :style="{ width: barWidth(day) + '%' }"
                />
              </span>
              <span class="w-6 shrink-0 text-right text-[9px] tabnum text-ink-soft">
                {{ day.index === null ? '—' : day.index }}
              </span>
            </div>
          </div>
        </div>

        <div class="dotted-rule mt-5" />

        <!-- 人格漂移 -->
        <div class="mt-4">
          <p class="text-[9px] tracking-[0.22em] text-ink-faint">人格漂移</p>
          <p class="mt-1 font-serif-cn text-[16px]">
            {{ weekly.persona.recent.name }}
            <span
              v-if="weekly.persona.drifted"
              class="ml-1 border border-chili/50 px-1 text-[9px] text-chili"
            >
              已漂移
            </span>
            <span
              v-else-if="weekly.persona.comparable"
              class="ml-1 border border-leaf/50 px-1 text-[9px] text-leaf"
            >
              稳定
            </span>
          </p>
          <p class="mt-1 text-[10px] leading-5 text-ink-soft">
            <template v-if="!weekly.persona.comparable">
              七天内或七天前样本不足 3 次，暂时无法判断是否漂移。
            </template>
            <template v-else-if="drifting">
              七天前你是「{{ weekly.persona.older.name }}」，现在是「{{
                weekly.persona.recent.name
              }}」。人格没有崩，只是换了方向。
            </template>
            <template v-else>
              和七天前一样，仍是「{{ weekly.persona.recent.name }}」。这说明它不是你今天的情绪，是你的习惯。
            </template>
          </p>
        </div>

        <p class="mt-4 font-serif-cn text-[12px] leading-6 text-ink/85">{{ verdict }}</p>
      </template>
    </article>

    <div class="mt-4 grid grid-cols-2 gap-3">
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5 disabled:opacity-50"
        :disabled="busy || weekly.count === 0"
        @click="saveImage"
      >
        {{ busy ? '生成中…' : '保存周报图' }}
      </button>
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5"
        @click="$emit('start')"
      >
        再诊断一次
      </button>
    </div>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      周报只统计本机近七天的记录。<br />
      跨设备不会同步，所以别指望它替你圆谎。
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
