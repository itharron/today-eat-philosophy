<script setup>
import { computed, ref } from 'vue'
import { axisPosition } from '../lib/engine'
import { formatTime } from '../lib/storage'

const props = defineProps({
  history: { type: Array, default: () => [] },
  personaStat: { type: Object, required: true }
})

const emit = defineEmits(['back', 'start', 'clear'])

const confirming = ref(false)

const persona = computed(() => props.personaStat.persona)
const stats = computed(() => props.personaStat.stats)
const hasEnough = computed(() => props.history.length >= 3)

const accent = computed(() => {
  const map = {
    chili: { text: 'text-chili', bg: 'bg-chili', border: 'border-chili', soft: 'bg-chili/10' },
    leaf: { text: 'text-leaf', bg: 'bg-leaf', border: 'border-leaf', soft: 'bg-leaf/10' },
    brass: { text: 'text-brass', bg: 'bg-brass', border: 'border-brass', soft: 'bg-brass/10' }
  }
  return map[persona.value.color] || map.brass
})

function requestClear() {
  if (!confirming.value) {
    confirming.value = true
    window.setTimeout(() => (confirming.value = false), 3000)
    return
  }
  confirming.value = false
  emit('clear')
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
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">饮食人格档案</p>
      <span class="w-9" />
    </div>

    <!-- 人格卡 -->
    <article class="sheet mt-4 border hairline px-5 py-6 anim-rise">
      <p class="text-[9px] tracking-[0.3em] text-ink-faint">PERSONALITY FILE</p>
      <h1 class="mt-3 font-serif-cn text-[34px] leading-tight" :class="accent.text">
        {{ persona.name }}
      </h1>
      <p class="mt-1 text-[9px] tracking-[0.26em] text-ink-faint">{{ persona.en }}</p>

      <p class="mt-4 font-serif-cn text-[15px] leading-7 text-ink">{{ persona.tagline }}</p>

      <div class="dotted-rule my-4" />

      <p class="text-[12px] leading-[2] text-ink/80">{{ persona.desc }}</p>

      <div class="mt-4 flex flex-wrap gap-2">
        <span
          v-for="t in persona.traits"
          :key="t"
          class="px-2 py-1 text-[10px] text-ink-soft"
          :class="accent.soft"
        >
          {{ t }}
        </span>
      </div>

      <div class="mt-5 border-l-2 pl-3" :class="accent.border">
        <p class="text-[9px] tracking-[0.22em] text-ink-faint">复诊建议</p>
        <p class="mt-1.5 font-serif-cn text-[12px] leading-6 text-ink/85">{{ persona.advice }}</p>
      </div>
    </article>

    <!-- 数据 -->
    <div class="mt-4 border hairline">
      <div class="grid grid-cols-3 divide-x divide-ink/10 border-b border-ink/10">
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[24px] leading-none tabnum">{{ stats.count }}</p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">诊断次数</p>
        </div>
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[24px] leading-none tabnum">
            {{ stats.avgIndex === null ? '—' : stats.avgIndex }}
          </p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">平均辜负指数</p>
        </div>
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[24px] leading-none tabnum">
            {{ stats.count ? stats.hotShare + '%' : '—' }}
          </p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">火锅派占比</p>
        </div>
      </div>
      <div class="grid grid-cols-3 divide-x divide-ink/10">
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[19px] leading-none tabnum">
            {{ stats.avgPrice === null ? '—' : '¥' + stats.avgPrice }}
          </p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">平均客单价</p>
        </div>
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[19px] leading-none tabnum">
            {{ stats.count ? stats.compromiseRate + '%' : '—' }}
          </p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">折中率</p>
        </div>
        <div class="px-3 py-4 text-center">
          <p class="font-serif-cn text-[14px] leading-none">
            {{ stats.avgX === null ? '—' : axisPosition(stats.avgX) }}
          </p>
          <p class="mt-1.5 text-[9px] tracking-wide text-ink-faint">长期坐标</p>
        </div>
      </div>
      <div class="flex justify-between border-t border-ink/10 px-3 py-2.5 text-[9px] text-ink-faint">
        <span class="tabnum">坐标波动 ±{{ Number.isFinite(stats.sd) ? stats.sd.toFixed(2) : '—' }}</span>
        <span>波动越大，人格越难确诊</span>
      </div>
    </div>

    <!-- 记录 -->
    <div class="mt-6">
      <div class="flex items-center justify-between">
        <p class="text-[10px] tracking-[0.26em] text-ink-soft">历 次 记 录</p>
        <p class="text-[9px] tabnum text-ink-faint">共 {{ history.length }} 条</p>
      </div>

      <div v-if="history.length === 0" class="mt-4 border border-dashed border-ink/20 px-5 py-8 text-center">
        <p class="font-serif-cn text-[15px] text-ink-soft">还没有任何诊断记录</p>
        <p class="mt-2 text-[11px] leading-6 text-ink-faint">
          人格不是想出来的，是吃出来的。<br />先做一次诊断，我们会开始记账。
        </p>
        <button
          type="button"
          class="mt-4 border border-ink px-5 py-2 text-[12px] active:bg-ink/5"
          @click="$emit('start')"
        >
          开始第一次诊断
        </button>
      </div>

      <ul v-else class="mt-3 border-t border-ink/10">
        <li
          v-for="item in history"
          :key="item.id + item.ts"
          class="flex items-start gap-3 border-b border-ink/10 py-3"
        >
          <div class="w-[52px] shrink-0 text-[9px] leading-4 text-ink-faint tabnum">
            {{ formatTime(item.ts) }}
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="font-serif-cn text-[14px] tabnum" :class="item.index >= 72 ? 'text-chili' : 'text-ink'">
                {{ item.index }}
              </span>
              <span class="text-[9px] text-ink-faint">{{ axisPosition(item.x) }}</span>
              <span v-if="item.band === 'middle'" class="border border-brass/50 px-1 text-[8px] text-brass">
                折中
              </span>
            </div>
            <p class="mt-1 truncate text-[11px] text-ink-soft">
              {{ item.dishes.map((d) => d.emoji + d.name).join(' · ') }}
            </p>
          </div>

          <div class="shrink-0 text-[10px] tabnum text-ink-faint">¥{{ item.price }}</div>
        </li>
      </ul>

      <div v-if="history.length" class="mt-5 flex justify-center">
        <button
          type="button"
          class="text-[10px] tracking-wide text-ink-faint underline decoration-dotted underline-offset-4"
          @click="requestClear"
        >
          {{ confirming ? '再点一次确认清空全部记录' : '清空所有记录' }}
        </button>
      </div>
    </div>

    <button
      type="button"
      class="mt-8 w-full bg-ink py-4 font-serif-cn text-[18px] tracking-wide text-paper active:scale-[0.99]"
      @click="$emit('start')"
    >
      {{ hasEnough ? '再诊断一次' : '开始诊断' }}
    </button>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      所有记录保存在本机浏览器（localStorage）。<br />
      换设备、清缓存，人格会重新开始。
    </p>
  </section>
</template>
