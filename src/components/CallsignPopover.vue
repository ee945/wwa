<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="callsign-popover"
      :style="{ left: x + 'px', top: y + 'px' }"
      @click.stop
    >
      <div class="pop-head">
        <span>{{ title }}</span>
        <button class="pop-close" type="button" @click="$emit('close')">×</button>
      </div>
      <ul class="pop-list">
        <li
          v-for="(e, idx) in visibleEntries"
          :key="e.key"
          class="pop-row"
        >
          <input
            v-if="canEdit(e) && editing === e.key"
            v-model="editVal"
            class="pop-input"
            autofocus
            @input="editVal = sanitizeCallsignInput(editVal)"
            @keyup.enter="commitEdit(e)"
            @keyup.esc="cancelEdit"
            @blur="commitEdit(e)"
          />
          <span
            v-else
            class="pop-callsign"
            :class="{ readonly: !canEdit(e) }"
            :title="canEdit(e) ? '点击编辑' : ''"
            @click="canEdit(e) && startEdit(e)"
          >{{ e.call }}</span>
          <!-- 浅色小字：仅本人视角且该条由协助台录入时显示协助者呼号 -->
          <span v-if="showProxy && e.by" class="pop-proxy">{{ byName(e.by) }}</span>
          <button
            v-if="canEdit(e)"
            class="pop-del"
            type="button"
            title="删除"
            @click="remove(e)"
          >×</button>
        </li>
        <li v-if="canAdd" class="pop-row pop-add-row">
          <input
            v-model="addVal"
            class="pop-input"
            placeholder="输入新呼号，回车添加"
            @input="addVal = sanitizeCallsignInput(addVal)"
            @keyup.enter="addCallsign"
          />
        </li>
      </ul>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { sanitizeCallsignInput } from '../lib/callsign'

const props = defineProps({
  show: Boolean,
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  title: { type: String, default: '' },
  /**
   * 窄表行数组：[{ key, call, by }]
   *   key  = 行唯一键（用于编辑定位）
   *   call = 通联呼号
   *   by   = 录入者 id（空 = 本人录入）
   */
  entries: { type: Array, default: () => [] },
  /** 是否显示协助者小字（仅本人/被协助者视角为 true） */
  showProxy: { type: Boolean, default: true },
  /** 当前用户 id，用于判断「这条是否我可编辑」 */
  selfId: { type: String, default: '' },
  /** 是否本人（被协助者）：本人可编辑全部；协助台仅可编辑自己录入的行 */
  isOwner: { type: Boolean, default: false },
  /** id → 呼号 映射，用于显示协助者呼号 */
  byMap: { type: Object, default: () => ({}) },
  /** 只读模式：仅查看呼号，隐藏新增/编辑/删除（用于协助被暂停时查看日志） */
  readonly: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'save', 'add', 'remove'])

const list = ref(props.entries.map((e) => ({ ...e })))
const editing = ref('')
const editVal = ref('')
const addVal = ref('')

watch(
  () => props.entries,
  (v) => {
    list.value = v.map((e) => ({ ...e }))
    editing.value = ''
    editVal.value = ''
    addVal.value = ''
  }
)

/**
 * 可见条目：协助台视角也看到全部呼号（避免重复通联），
 * 只是不显示其他协助者的小字、且不能编辑他人录入的行。
 */
const visibleEntries = computed(() => list.value)

/** 是否允许新增（只读模式禁用；本人可新增；协助台可新增自己的） */
const canAdd = computed(() => {
  if (props.readonly) return false
  return props.isOwner || !!props.selfId
})

/** 该条是否可编辑/删除（只读模式一律禁止） */
function canEdit(e) {
  if (props.readonly) return false
  if (props.isOwner) return true
  return e.by === props.selfId
}

function byName(id) {
  if (!id) return ''
  return props.byMap[id] || ''
}

function startEdit(e) {
  editing.value = e.key
  editVal.value = e.call
}

function cancelEdit() {
  editing.value = ''
  editVal.value = ''
}

function commitEdit(e) {
  if (editing.value !== e.key) return
  const newVal = editVal.value.trim().toUpperCase()
  cancelEdit()
  if (newVal && newVal !== e.call) {
    // 乐观更新：立即刷新本地列表，等父组件数据回传后再由 watch 覆盖
    const item = list.value.find((x) => x.key === e.key)
    if (item) item.call = newVal
    emit('save', { key: e.key, call: newVal })
  }
}

function remove(e) {
  if (editing.value === e.key) cancelEdit()
  // 乐观更新：立即从本地列表移除
  const idx = list.value.findIndex((x) => x.key === e.key)
  if (idx !== -1) list.value.splice(idx, 1)
  emit('remove', { key: e.key })
}

function addCallsign() {
  const val = addVal.value.trim().toUpperCase()
  if (!val) return
  addVal.value = ''
  // 乐观更新：立即插入本地列表（临时 key），父组件回传后由 watch 替换
  const by = props.isOwner ? '' : props.selfId
  const tmpKey = '__tmp__' + Date.now()
  list.value.push({ key: tmpKey, call: val, by })
  emit('add', { call: val, by })
}
</script>

<style scoped>
.callsign-popover {
  position: fixed;
  z-index: 1000;
  width: 220px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}
.pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #202429;
  border-bottom: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-muted);
}
.pop-close {
  border: none;
  background: transparent;
  font-size: 18px;
  line-height: 1;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0 2px;
}
.pop-close:hover { color: var(--text); }
.pop-list {
  list-style: none;
  margin: 0;
  padding: 4px 0;
  max-height: 300px;
  overflow-y: auto;
}
.pop-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  min-height: 30px;
}
.pop-row + .pop-row { border-top: 1px solid var(--border-light); }
.pop-callsign {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  color: var(--text);
  letter-spacing: 0.5px;
  padding: 2px 0;
  border-radius: 4px;
}
.pop-callsign:hover { background: var(--bg-hover); }
.pop-callsign.readonly { cursor: default; }
.pop-callsign.readonly:hover { background: transparent; }
.pop-input {
  flex: 1;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
  padding: 3px 6px;
  border: 1px solid var(--primary);
  border-radius: 4px;
  outline: none;
  min-width: 0;
  background: var(--bg-card-2);
  color: var(--text);
}
.pop-del {
  flex: none;
  border: none;
  background: transparent;
  color: #cbd5e1;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  padding: 0 3px;
  border-radius: 4px;
}
.pop-del:hover { color: #ef9a9a; background: rgba(229, 57, 53, 0.18); }
.pop-proxy {
  flex: none;
  font-size: 10px;
  color: var(--text-muted);
  opacity: 0.8;
  white-space: nowrap;
}
.pop-add-row {
  border-top: 1px dashed var(--border);
  margin-top: 2px;
}
.pop-add-row .pop-input {
  border: 1px dashed var(--border);
  font-weight: 500;
  color: var(--text-muted);
}
.pop-add-row .pop-input:focus { border-color: var(--primary); color: var(--text); }
.pop-add-row .pop-input::placeholder { color: #cbd5e1; font-weight: 400; }
</style>
