<template>
  <div class="cs-wrap">
    <textarea
      ref="taRef"
      class="cs-input"
      :value="modelValue"
      :rows="rows"
      :placeholder="placeholder"
      autocomplete="off"
      spellcheck="false"
      @input="onInput"
      @keydown="onKeydown"
      @keyup="onKeyup"
      @click="refresh"
      @focus="refresh"
      @blur="open = false"
    ></textarea>

    <ul v-if="visible" class="cs-menu" role="listbox">
      <li
        v-for="(c, i) in matches"
        :key="c"
        class="cs-item"
        :class="{ active: i === activeIndex }"
        role="option"
        :aria-selected="i === activeIndex"
        @mousedown.prevent="pick(c)"
        @mouseenter="activeIndex = i"
      >{{ c }}</li>
    </ul>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { sanitizeCallsignLines, filterCallsignCandidates } from '../lib/callsign'

/**
 * 呼号多行输入框 + 自动提示下拉。
 * 候选来自当前活动的 activator 列表；输入前缀即筛选（如输入 B 列出所有 B 开头的呼号），
 * 点选或回车/Tab 选中后替换当前行，末行会自动补换行，方便连续逐个点选。
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  candidates: { type: Array, default: () => [] },
  rows: { type: Number, default: 2 },
  placeholder: { type: String, default: '每行一个呼号' },
})
const emit = defineEmits(['update:modelValue'])

const taRef = ref(null)
const open = ref(false)
const activeIndex = ref(0)
const query = ref('')

/** 光标所在行信息 */
function lineInfo(v, pos) {
  const before = String(v || '').slice(0, pos)
  const lineStart = before.lastIndexOf('\n') + 1
  let lineEnd = v.indexOf('\n', pos)
  if (lineEnd === -1) lineEnd = v.length
  return { lineStart, lineEnd, line: v.slice(lineStart, lineEnd) }
}

/** 当前输入行 → 模糊匹配的候选（精确 > 前缀 > 连续包含 > 顺序子序列）；已完整输入候选时不再提示 */
const matches = computed(() => {
  const q = query.value
  if (!q) return []
  if (props.candidates.some((c) => String(c).toUpperCase() === q)) return []
  return filterCallsignCandidates(props.candidates, q)
})

const visible = computed(() => open.value && matches.value.length > 0)

function refresh() {
  const el = taRef.value
  if (!el) return
  const info = lineInfo(el.value, el.selectionStart ?? el.value.length)
  const q = String(info.line || '').trim().toUpperCase()
  if (q !== query.value) activeIndex.value = 0
  query.value = q
  open.value = q.length > 0
}

function onInput(e) {
  const el = e.target
  const cleaned = sanitizeCallsignLines(el.value)
  if (cleaned !== el.value) {
    const pos = Math.min(el.selectionStart ?? cleaned.length, cleaned.length)
    el.value = cleaned
    el.setSelectionRange(pos, pos)
  }
  emit('update:modelValue', cleaned)
  refresh()
}

function onKeyup(e) {
  if (['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) return
  refresh()
}

function onKeydown(e) {
  if (!visible.value) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % matches.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + matches.value.length) % matches.value.length
  } else if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault()
    pick(matches.value[activeIndex.value])
  } else if (e.key === 'Escape') {
    e.preventDefault()
    open.value = false
  }
}

/** 选中候选：替换当前行；若是最后一行则自动补换行并定位到新行 */
function pick(c) {
  const el = taRef.value
  if (!el || !c) return
  const v = props.modelValue || ''
  const pos = el.selectionStart ?? v.length
  const { lineStart, lineEnd } = lineInfo(v, pos)
  const after = v.slice(lineEnd)
  let insert = c
  let cursor
  if (!after) {
    insert = c + '\n'
    cursor = lineStart + insert.length
  } else {
    cursor = lineStart + c.length
  }
  const next = v.slice(0, lineStart) + insert + after
  emit('update:modelValue', next)
  open.value = false
  query.value = ''
  activeIndex.value = 0
  nextTick(() => {
    const ta = taRef.value
    if (!ta) return
    ta.focus()
    ta.setSelectionRange(cursor, cursor)
  })
}
</script>

<style scoped>
.cs-wrap { position: relative; }

.cs-input {
  display: block;
  width: 100%;
  min-height: 52px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  line-height: 1.5;
  background: var(--bg-card-2);
  color: var(--text);
  resize: vertical;
  box-sizing: border-box;
}
.cs-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.18);
}

.cs-menu {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 4px);
  z-index: 40;
  margin: 0;
  padding: 4px;
  list-style: none;
  max-height: 240px;
  overflow-y: auto;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
}
.cs-item {
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--text);
  cursor: pointer;
}
.cs-item.active,
.cs-item:hover {
  background: rgba(245, 166, 35, 0.18);
  color: #ffc247;
}
</style>
