<script setup>
import { computed } from 'vue'
import DISHES from '../data/dishes.json'

const props = defineProps({
  count: { type: Number, default: 0 },
  persona: { type: Object, required: true }
})

defineEmits(['start', 'open-persona'])

const personaLabel = computed(() =>
  props.count >= 3 ? `${props.persona.name}` : '尚未确诊'
)
</script>

<template>
  <main class="relative flex min-h-dvh flex-col px-6 pt-7 safe-bottom">
    <!-- 诊所抬头 -->
    <header class="flex items-start justify-between">
      <div>
        <p class="text-[11px] tracking-[0.32em] text-ink-soft">今日饮食诊所</p>
        <p class="mt-1 text-[11px] tracking-[0.18em] text-ink-faint">EST. 2026 · 全年无休</p>
      </div>
      <div class="stamp flex h-14 w-14 flex-col items-center justify-center text-chili anim-stamp">
        <span class="font-serif-cn text-[15px] leading-none">已营业</span>
        <span class="mt-1 text-[8px] tracking-[0.1em] opacity-70">OPEN</span>
      </div>
    </header>

    <!-- 主标题 -->
    <section class="flex flex-1 flex-col justify-center py-8">
      <p class="text-[11px] tracking-[0.34em] text-chili anim-fade">情绪诊断 ／ 非口味调查</p>

      <h1 class="mt-6 font-serif-cn text-[56px] leading-[1.08] tracking-tight anim-rise">
        今天<br />
        吃什么
      </h1>
      <p class="mt-1 font-serif-cn text-[22px] tracking-[0.5em] text-ink-soft anim-rise">哲 学</p>

      <div class="mt-9 border-l-2 border-chili/80 pl-4 anim-rise">
        <p class="text-[15px] leading-[1.9] text-ink-soft">
          先问你<span class="text-ink">今天有没有被生活辜负</span>，<br />
          再决定推荐火锅还是沙拉。
        </p>
      </div>

      <div class="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-ink-faint">
        <span class="tabnum">{{ DISHES.length }} 道菜入库</span>
        <span>3 道情绪题</span>
        <span>1 份诊断书</span>
      </div>
    </section>

    <!-- 操作区 -->
    <section class="pb-2">
      <button
        type="button"
        class="group flex w-full items-center justify-between bg-ink px-6 py-4 text-paper transition active:scale-[0.99]"
        @click="$emit('start')"
      >
        <span class="font-serif-cn text-[19px] tracking-wide">开始诊断</span>
        <span class="text-[13px] tracking-[0.2em] opacity-70 transition group-hover:translate-x-1">→</span>
      </button>

      <button
        type="button"
        class="mt-3 flex w-full items-center justify-between border border-ink/20 px-6 py-3.5 text-left transition active:scale-[0.99]"
        @click="$emit('open-persona')"
      >
        <span>
          <span class="block text-[10px] tracking-[0.22em] text-ink-faint">饮食人格档案</span>
          <span class="mt-0.5 block font-serif-cn text-[16px] text-ink">{{ personaLabel }}</span>
        </span>
        <span class="text-[11px] tabnum text-ink-faint">{{ count }} 次诊断</span>
      </button>

      <p class="mt-6 text-center text-[10px] leading-5 tracking-wide text-ink-faint">
        本诊所不提供营养建议，只提供今晚的答案。<br />
        诊断结果与你的胃共同负责。
      </p>
    </section>
  </main>
</template>
