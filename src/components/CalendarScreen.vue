<script setup>
import { computed, ref } from 'vue'
import { buildMonthCalendar, shiftMonth } from '../lib/calendar'
import { computeStreak } from '../lib/streak'
import { WEEKDAY_LABELS, monthLabel } from '../lib/day'
import { CALENDAR_NOTES, STREAK_LINES } from '../data/copy'
import { formatTime } from '../lib/storage'

const props = defineProps({
  history: { type: Array, default: () => [] },
  makeups: { type: Array, default: () => [] }
})

const emit = defineEmits(['back', 'start', 'makeup'])

const today = new Date()
const cursor = ref({ year: today.getFullYear(), month: today.getMonth() + 1 })
const selectedDay = ref(null)

const streak = computed(() => computeStreak(props.history, { today, makeups: props.makeups }))
const calendar = computed(() =>
  buildMonthCalendar(props.history, { today, year: cursor.value.year, month: cursor.value.month })
)
const isCurrentMonth = computed(
  () => cursor.value.year === today.getFullYear() && cursor.value.month === today.getMonth() + 1
)

const streakLine = computed(() => {
  const s = streak.value
  if (s.days === 0) return s.canMakeup ? STREAK_LINES.broken : STREAK_LINES.empty
  return s.activeToday ? STREAK_LINES.alive : STREAK_LINES.pending
})

const selected = computed(() => {
  if (!selectedDay.value) return null
  for (const week of calendar.value.weeks) {
    const hit = week.find((cell) => cell.day === selectedDay.value && cell.inMonth)
    if (hit) return hit
  }
  return null
})

const note = computed(() => CALENDAR_NOTES[calendar.value.stats.recordedDays % CALENDAR_NOTES.length])

function cellStyle(cell) {
  if (!cell.inMonth) return { background: 'transparent', color: 'transparent', borderColor: 'transparent' }
  if (cell.level === 0) return { background: '#e8e3d9', color: '#9c9387' }
  const alpha = [0, 0.18, 0.36, 0.6, 0.88][cell.level]
  return { background: `rgba(178, 58, 44, ${alpha})`, color: cell.level >= 3 ? '#f6f0e4' : '#1b1917' }
}

function goMonth(delta) {
  cursor.value = shiftMonth(cursor.value.year, cursor.value.month, delta)
  selectedDay.value = null
}

function pick(cell) {
  if (!cell.inMonth || cell.isFuture) return
  selectedDay.value = selectedDay.value === cell.day ? null : cell.day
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
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">被辜负日历</p>
      <span class="w-9" />
    </div>

    <!-- 连续诊断 -->
    <article class="sheet mt-4 border hairline px-5 py-5 anim-rise">
      <div class="flex items-end justify-between">
        <div>
          <p class="text-[9px] tracking-[0.24em] text-ink-faint">连续诊断</p>
          <div class="mt-1 flex items-baseline gap-2">
            <span class="font-serif-cn text-[46px] leading-none tabnum text-chili">{{ streak.days }}</span>
            <span class="text-[11px] text-ink-faint">天</span>
          </div>
        </div>
        <div class="pb-1 text-right">
          <p v-if="streak.title" class="font-serif-cn text-[15px] text-brass">{{ streak.title.name }}</p>
          <p v-else class="text-[10px] text-ink-faint">
            距离「三日诊者」还差 {{ 3 - streak.days }} 天
          </p>
          <p class="mt-1 text-[9px] text-ink-faint">
            {{ streak.nextMilestone ? `下一枚称号：${streak.nextMilestone} 天` : '已拿下全部称号' }}
          </p>
        </div>
      </div>

      <p v-if="streak.title" class="mt-2 font-serif-cn text-[12px] leading-6 text-ink-soft">
        {{ streak.title.line }}
      </p>
      <p class="mt-2 text-[10px] leading-5 text-ink-faint">{{ streakLine }}</p>

      <button
        v-if="streak.canMakeup"
        type="button"
        class="mt-3 w-full border border-dashed border-chili/60 py-2.5 text-[11px] tracking-wide text-chili active:bg-chili/5"
        @click="$emit('makeup', streak.makeupDay)"
      >
        补诊一天 · 补上 {{ streak.makeupDay }}（补完 {{ streak.afterMakeup }} 天，仅此一次）
      </button>
      <p v-else-if="!streak.canMakeup && streak.usedMakeup" class="mt-3 text-[9px] text-ink-faint">
        补诊机会已用完。断签之后，只能重新开始。
      </p>
    </article>

    <!-- 月视图 -->
    <div class="mt-5 border hairline">
      <div class="flex items-center justify-between border-b border-ink/10 px-3 py-2.5">
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center text-[13px] text-ink-soft active:bg-ink/5"
          aria-label="上个月"
          @click="goMonth(-1)"
        >
          ‹
        </button>
        <p class="font-serif-cn text-[14px]">{{ monthLabel(cursor.year, cursor.month) }}</p>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center text-[13px] text-ink-soft active:bg-ink/5 disabled:opacity-25"
          aria-label="下个月"
          :disabled="isCurrentMonth"
          @click="goMonth(1)"
        >
          ›
        </button>
      </div>

      <div class="grid grid-cols-7 px-2 pt-2 text-center text-[9px] text-ink-faint">
        <span v-for="w in WEEKDAY_LABELS" :key="w" class="py-1">{{ w }}</span>
      </div>

      <div class="px-2 pb-2">
        <div v-for="(week, wi) in calendar.weeks" :key="wi" class="grid grid-cols-7 gap-1">
          <button
            v-for="cell in week"
            :key="cell.day"
            type="button"
            class="relative flex aspect-square flex-col items-center justify-center border text-[10px] tabnum transition"
            :class="[
              cell.isToday ? 'border-ink' : 'border-transparent',
              cell.inMonth && !cell.isFuture ? 'active:scale-95' : '',
              selectedDay === cell.day && cell.inMonth ? 'ring-1 ring-chili' : ''
            ]"
            :style="cellStyle(cell)"
            :aria-label="`${cell.day}${cell.count ? ' 有诊断记录' : ' 无记录'}`"
            :disabled="!cell.inMonth || cell.isFuture"
            @click="pick(cell)"
          >
            <span>{{ cell.date }}</span>
            <span v-if="cell.count > 1" class="text-[7px] opacity-70">×{{ cell.count }}</span>
            <span v-else-if="cell.count === 1" class="mt-[2px] h-[3px] w-[3px] rounded-full bg-current opacity-60" />
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-ink/10 px-3 py-2 text-[9px] text-ink-faint">
        <span class="tabnum">本月 {{ calendar.stats.recordedDays }} 天有记录</span>
        <span class="tabnum">空白 {{ calendar.stats.blankDays }} 天</span>
      </div>
    </div>

    <p class="mt-2 text-[9px] leading-5 text-ink-faint">{{ note }}</p>

    <!-- 某天回看 -->
    <div v-if="selected" class="mt-4 border hairline anim-fade">
      <div class="flex items-center justify-between border-b border-ink/10 px-4 py-2.5">
        <p class="font-serif-cn text-[14px]">{{ selected.day }}</p>
        <p v-if="selected.count" class="text-[9px] tabnum text-ink-faint">
          日均指数 {{ selected.index }} · ¥{{ selected.price }}
        </p>
        <p v-else class="text-[9px] text-ink-faint">没有诊断记录</p>
      </div>

      <div v-if="selected.count" class="divide-y divide-ink/10">
        <div v-for="record in selected.records" :key="record.id + record.ts" class="px-4 py-3">
          <div class="flex items-center justify-between">
            <p class="text-[10px] tabnum text-ink-faint">
              {{ formatTime(record.ts) }}{{ record.mealLabel ? ' · ' + record.mealLabel : '' }}
            </p>
            <p class="font-serif-cn text-[15px] tabnum" :class="record.index >= 72 ? 'text-chili' : 'text-ink'">
              {{ record.index }}
            </p>
          </div>
          <p class="mt-1 text-[11px] leading-5 text-ink-soft">
            {{ record.dishes.map((d) => d.emoji + d.name).join(' · ') }}
          </p>
        </div>
      </div>

      <button
        v-else
        type="button"
        class="w-full px-4 py-4 text-[11px] text-ink-soft active:bg-ink/5"
        @click="$emit('start')"
      >
        那天没有来诊所。现在诊断一次，把今天补上 →
      </button>
    </div>

    <button
      type="button"
      class="mt-6 w-full bg-ink py-4 font-serif-cn text-[18px] tracking-wide text-paper active:scale-[0.99]"
      @click="$emit('start')"
    >
      今天再诊断一次
    </button>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      颜色越深，那天被生活摩擦得越厉害。<br />
      日历只读取本机记录，不上传任何内容。
    </p>
  </section>
</template>
