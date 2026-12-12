<script setup>
import { computed, onMounted, ref } from 'vue'
import { COMPROMISE_NOTES, RELAX_NOTICES } from '../data/copy'
import { axisPosition, ROLE_LABEL, STAPLE_LABEL } from '../lib/engine'
import { buildShareText, copyText, downloadShareImage } from '../lib/share'
import { buildResultLink, compareWithHistory } from '../lib/link'

const props = defineProps({
  result: { type: Object, required: true },
  persona: { type: Object, required: true },
  historyCount: { type: Number, default: 0 },
  history: { type: Array, default: () => [] }
})

const emit = defineEmits(['again', 'reroll', 'reject', 'open-persona', 'home'])

const toast = ref('')
const counting = ref(0)
const busy = ref(false)
let toastTimer = 0

const profile = computed(() => props.result.profile)
const picks = computed(() => props.result.picks)
const report = computed(() => props.result.report)

const indexLabel = computed(() => {
  const i = profile.value.index
  if (i <= 20) return '基本冷静'
  if (i <= 45) return '轻度失衡'
  if (i <= 72) return '中度辜负'
  return '重度辜负'
})

const indexColor = computed(() => {
  const i = profile.value.index
  if (i >= 72) return 'text-chili'
  if (i >= 40) return 'text-brass'
  return 'text-leaf'
})

const axisPercent = computed(() => ((profile.value.x + 1) / 2) * 100)
const isMiddle = computed(() => profile.value.band === 'middle')
const compromiseNote = computed(() => COMPROMISE_NOTES[profile.value.index % COMPROMISE_NOTES.length])
const hasPersona = computed(() => props.historyCount >= 3)

const roleLabel = (dish) =>
  dish.stapleType ? `${ROLE_LABEL[dish.role]} · ${STAPLE_LABEL[dish.stapleType]}` : ROLE_LABEL[dish.role]

const structureText = computed(() =>
  picks.value
    .map((dish) => (dish.stapleType ? `${ROLE_LABEL[dish.role]}（${STAPLE_LABEL[dish.stapleType]}）` : ROLE_LABEL[dish.role]))
    .join(' + ')
)

const relaxNotice = computed(() => {
  const { relaxed, repeated } = props.result
  if (repeated) return RELAX_NOTICES.exhausted
  return relaxed ? RELAX_NOTICES[relaxed] || '' : ''
})

const isFriend = computed(() => Boolean(props.result.friend))
const friendNote = computed(() =>
  isFriend.value ? compareWithHistory(profile.value, props.history) : null
)

const stripPrefix = (text, prefix) => (text.startsWith(prefix) ? text.slice(prefix.length) : text)

onMounted(() => {
  const target = profile.value.index
  const startTime = performance.now()
  const tick = (now) => {
    const p = Math.min(1, (now - startTime) / 850)
    counting.value = Math.round(target * (1 - Math.pow(1 - p, 3)))
    if (p < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})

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
    await new Promise((r) => window.setTimeout(r, 30))
    const ok = await downloadShareImage(props.result, hasPersona.value ? props.persona : null)
    showToast(ok ? '分享图已保存到相册或下载目录' : '生成失败，请重试')
  } catch {
    showToast('生成失败，请重试')
  } finally {
    busy.value = false
  }
}

async function copyShare() {
  const text = buildShareText(props.result, hasPersona.value ? props.persona : null)
  const ok = await copyText(text)
  showToast(ok ? '分享文案已复制' : '复制失败，请长按页面手动选择')
}

async function copyLink() {
  const link = buildResultLink(props.result)
  if (!link) {
    showToast('这条结果无法生成链接，请重新诊断一次')
    return
  }
  const text = `${buildShareText(props.result, null)}\n\n同一份诊断：${link}`
  const ok = await copyText(text)
  showToast(ok ? '结果链接已复制，朋友点开会看到同一份' : '复制失败，请手动复制地址栏')
}

function reroll() {
  emit('reroll')
}

function rejectDish(dish) {
  emit('reject', dish)
  showToast(`已记下「${dish.name}」，已换一批`)
}
</script>

<template>
  <section class="px-5 pt-6 pb-8">
    <!-- 顶部返回 -->
    <div class="mb-3 flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center border border-ink/15 text-[13px] text-ink-soft active:bg-ink/5"
        aria-label="回到首页"
        @click="$emit('home')"
      >
        ←
      </button>
      <p class="text-[10px] tracking-[0.3em] text-ink-faint">
        {{ result.mealInfo ? result.mealInfo.label + ' · 诊断结果' : '诊断结果' }}
      </p>
      <span class="w-9" />
    </div>

    <!-- 朋友分享进来的诊断 -->
    <div
      v-if="isFriend"
      class="mb-3 border border-dashed border-chili/60 bg-chili/5 px-4 py-3 anim-fade"
    >
      <p class="text-[9px] tracking-[0.26em] text-chili">这是朋友的诊断</p>
      <p class="mt-1.5 font-serif-cn text-[12px] leading-6 text-ink-soft">{{ friendNote.line }}</p>
      <p class="mt-1 text-[9px] text-ink-faint">这份没有写进你的本地记录，看完就可以放下。</p>
    </div>

    <!-- 诊断书 -->
    <article class="sheet border hairline px-5 pt-6 pb-7 anim-rise">
      <div class="flex items-start justify-between">
        <div>
          <h1 class="font-serif-cn text-[32px] leading-none tracking-tight">诊断书</h1>
          <p class="mt-2 text-[8px] tracking-[0.28em] text-ink-faint">DIETARY EMOTION REPORT</p>
        </div>
        <div class="text-right text-[9px] leading-4 text-ink-faint tabnum">
          <p>{{ report.number }}</p>
          <p>{{ report.dateLabel }}</p>
        </div>
      </div>

      <div class="dotted-rule mt-4" />

      <!-- 被辜负指数 -->
      <div class="mt-5">
        <div class="flex items-end justify-between">
          <div>
            <p class="text-[10px] tracking-[0.22em] text-ink-soft">被辜负指数</p>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="font-serif-cn text-[62px] leading-none tabnum" :class="indexColor">
                {{ counting }}
              </span>
              <span class="text-[11px] text-ink-faint">/ 100</span>
            </div>
          </div>
          <div class="pb-2 text-right">
            <p class="font-serif-cn text-[15px]" :class="indexColor">{{ indexLabel }}</p>
            <p class="mt-1 text-[9px] tracking-wide text-ink-faint">指数越高 · 处方越放纵</p>
          </div>
        </div>

        <div class="relative mt-4 h-[6px] w-full bg-ink/10">
          <div
            class="h-full w-full"
            style="background: linear-gradient(90deg, #4e7350 0%, #b08a3e 52%, #b23a2c 100%)"
          />
          <div
            class="absolute top-[-4px] h-[14px] w-[3px] bg-ink transition-all duration-700"
            :style="{ left: 'calc(' + profile.index + '% - 1px)' }"
          />
        </div>
        <div class="mt-1.5 flex justify-between text-[9px] text-ink-faint">
          <span>冷静</span>
          <span>被生活摩擦</span>
        </div>
      </div>

      <!-- 坐标 -->
      <div class="mt-5">
        <div class="flex items-center justify-between text-[10px] text-ink-soft">
          <span class="tracking-[0.18em]">今日坐标</span>
          <span class="font-serif-cn text-[13px] text-ink">{{ axisPosition(profile.x) }}</span>
        </div>

        <div class="relative mt-3 h-[10px]">
          <div class="absolute top-[4px] h-[2px] w-full bg-ink/20" />
          <div
            class="absolute top-[1px] h-[8px] w-[8px] rounded-full border-2 border-paper bg-chili transition-all duration-700"
            :style="{ left: 'calc(' + axisPercent + '% - 4px)' }"
          />
          <div class="absolute top-[1px] left-0 h-[8px] w-[8px] rounded-full bg-chili/40" />
          <div class="absolute top-[1px] right-0 h-[8px] w-[8px] rounded-full bg-leaf/40" />
        </div>

        <div class="mt-2 flex justify-between text-[9px]">
          <span class="text-chili tabnum">火锅派 {{ profile.hotPercent }}%</span>
          <span class="text-leaf tabnum">沙拉派 {{ 100 - profile.hotPercent }}%</span>
        </div>
      </div>

      <div class="dotted-rule mt-5" />

      <!-- 处方 -->
      <div class="mt-5">
        <div class="flex items-center justify-between">
          <p class="text-[10px] tracking-[0.26em] text-ink-soft">处 方</p>
          <p class="text-[9px] tracking-wide text-ink-faint">
            合计 ¥{{ result.totalPrice }} · {{ result.totalKcal }} kcal
          </p>
        </div>

        <div v-if="isMiddle" class="mt-3 border border-dashed border-brass/60 bg-brass/5 px-3 py-2">
          <p class="text-[9px] tracking-[0.18em] text-brass">折中处方 · 不必二选一</p>
          <p class="mt-1 text-[11px] leading-5 text-ink-soft">{{ compromiseNote }}</p>
        </div>

        <p class="mt-2 text-[9px] leading-4 text-ink-faint">{{ report.basis }}</p>
        <p class="mt-1 text-[9px] leading-4 text-ink-faint">本餐结构：{{ structureText }}</p>

        <div
          v-if="relaxNotice"
          class="mt-3 border border-dashed border-brass/60 bg-brass/5 px-3 py-2"
        >
          <p class="text-[10px] leading-5 text-brass">{{ relaxNotice }}</p>
        </div>

        <div
          v-for="dish in picks"
          :key="dish.id"
          class="mt-3 flex gap-3 border border-ink/12 bg-paper/40 p-3"
        >
          <div class="flex h-14 w-14 shrink-0 items-center justify-center bg-paper-deep/70 text-[26px]">
            {{ dish.emoji }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="border border-ink/20 px-1.5 py-0.5 text-[9px] tracking-[0.16em] text-ink-soft">
                {{ roleLabel(dish) }}
              </span>
              <span class="shrink-0 text-[11px] tabnum text-ink-soft">¥{{ dish.price }}</span>
            </div>
            <h3 class="mt-1 truncate font-serif-cn text-[18px]">{{ dish.name }}</h3>
            <p class="mt-1 text-[10px] tabnum text-ink-faint">
              {{ dish.flavor }} · {{ dish.kcal }} kcal · 约 {{ dish.min }} 分钟
            </p>
            <p class="mt-2 font-serif-cn text-[12px] leading-5 text-ink-soft">{{ dish.line }}</p>
            <div class="mt-2 flex items-end justify-between gap-2">
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="m in dish.mood"
                  :key="m"
                  class="border border-ink/10 px-1.5 py-0.5 text-[9px] text-ink-faint"
                >
                  {{ m }}
                </span>
              </div>
              <button
                v-if="!isFriend"
                type="button"
                class="shrink-0 text-[9px] text-ink-faint underline decoration-dotted underline-offset-4 active:text-chili"
                :aria-label="`不想吃 ${dish.name}`"
                @click="rejectDish(dish)"
              >
                不想吃
              </button>
            </div>
          </div>
        </div>

        <button
          v-if="!isFriend"
          type="button"
          class="mt-4 w-full border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5"
          @click="reroll"
        >
          换一批 · 重新抽一餐
        </button>
      </div>

      <div class="dotted-rule mt-5" />

      <!-- 诊断正文 -->
      <div class="mt-5 space-y-4 text-[12px] leading-[1.95] text-ink/85">
        <div>
          <p class="mb-1 text-[9px] tracking-[0.26em] text-ink-faint">主 诉</p>
          <p class="font-serif-cn">{{ report.chief }}</p>
        </div>
        <div>
          <p class="mb-1 text-[9px] tracking-[0.26em] text-ink-faint">现病史</p>
          <p class="font-serif-cn">{{ stripPrefix(report.history, '现病史：') }}</p>
        </div>
        <div>
          <p class="mb-1 text-[9px] tracking-[0.26em] text-ink-faint">诊 断</p>
          <p class="font-serif-cn font-semibold">{{ stripPrefix(report.diagnosis, '诊断：') }}</p>
        </div>
        <div>
          <p class="mb-1 text-[9px] tracking-[0.26em] text-ink-faint">医 嘱</p>
          <p class="font-serif-cn">{{ stripPrefix(report.advice, '医嘱：') }}</p>
        </div>
      </div>

      <div class="mt-5 bg-paper-deep/50 px-3 py-2.5">
        <p class="text-[10px] leading-5 text-ink-soft">{{ report.warning }}</p>
      </div>

      <!-- 落款 -->
      <div class="mt-6 flex items-end justify-between">
        <div class="text-[9px] leading-5 text-ink-faint">
          <p>{{ report.doctor }}</p>
          <p class="mt-1 max-w-[210px]">{{ report.closing }}</p>
        </div>
        <div class="stamp flex h-[68px] w-[68px] flex-col items-center justify-center text-chili/80 anim-stamp">
          <span class="font-serif-cn text-[16px] leading-none">已诊断</span>
          <span class="mt-1 text-[7px] tracking-[0.08em]">不能当饭吃</span>
        </div>
      </div>
    </article>

    <!-- 分享 -->
    <div class="mt-4 grid grid-cols-2 gap-3">
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5 disabled:opacity-50"
        :disabled="busy"
        @click="saveImage"
      >
        {{ busy ? '生成中…' : '生成分享图' }}
      </button>
      <button
        type="button"
        class="border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5"
        @click="copyShare"
      >
        复制分享文案
      </button>
    </div>

    <button
      type="button"
      class="mt-3 w-full border border-ink/25 py-3 text-[12px] tracking-wide active:bg-ink/5"
      @click="copyLink"
    >
      复制结果链接 · 朋友点开看到同一份
    </button>

    <!-- 饮食人格 -->
    <button
      type="button"
      class="mt-4 flex w-full items-center justify-between border border-ink/15 px-4 py-3.5 text-left active:bg-ink/5"
      @click="$emit('open-persona')"
    >
      <div class="min-w-0">
        <p class="text-[9px] tracking-[0.26em] text-ink-faint">饮食人格</p>
        <p class="mt-1 font-serif-cn text-[17px]">
          {{ persona.name }}
          <span class="ml-1 text-[9px] tracking-widest text-ink-faint">{{ persona.en }}</span>
        </p>
        <p class="mt-1 truncate text-[11px] text-ink-soft">
          {{ hasPersona ? persona.tagline : `再诊断 ${3 - historyCount} 次即可确诊（当前 ${historyCount} 次）` }}
        </p>
      </div>
      <span class="ml-3 shrink-0 text-[13px] text-ink-faint">→</span>
    </button>

    <button
      type="button"
      class="mt-3 w-full bg-ink py-4 font-serif-cn text-[18px] tracking-wide text-paper active:scale-[0.99]"
      @click="$emit('again')"
    >
      再诊断一次
    </button>

    <p class="mt-5 text-center text-[9px] leading-5 text-ink-faint">
      本诊断书由本地生成，不经过任何服务器。<br />
      你的情绪只留在这台设备上。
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
