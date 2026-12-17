<template>
  <div class="app">
    <header v-if="user.logged" class="app-header">
      <div class="header-inner">
        <router-link to="/" class="brand">
          <span class="brand-logo">W</span>
          <span class="brand-name">WWA 通联日志</span>
        </router-link>

        <nav class="nav">
          <router-link v-if="events.current" to="/" class="nav-link">实时战况</router-link>
          <router-link v-if="events.current" to="/logs" class="nav-link">通联日志</router-link>
          <router-link v-if="events.current && user.isHelper" to="/assist" class="nav-link">协助通联</router-link>
          <router-link v-if="user.isAdmin" to="/settings" class="nav-link">活动设置</router-link>
          <router-link v-if="user.isAdmin" to="/review" class="nav-link">审核</router-link>

          <!-- 往期活动下拉 -->
          <div class="history-dropdown" @click.stop>
            <button class="nav-link history-btn" type="button" @click="toggleHistory">
              往期活动 ▾
            </button>
            <div v-if="historyOpen" class="history-menu">
              <div v-if="!events.events.length" class="history-empty">暂无活动</div>
              <router-link
                v-for="e in sortedEvents"
                :key="e.id"
                :to="'/history/' + e.id"
                class="history-item"
                :class="{ current: e.is_current }"
                @click="historyOpen = false"
              >
                <span class="history-name">{{ e.name }}</span>
                <span v-if="e.is_current" class="history-current-tag">当前</span>
                <span v-else-if="e.locked" class="history-lock-tag">🔒</span>
              </router-link>
            </div>
          </div>
        </nav>

        <div class="user-box">
          <span v-if="events.current" class="current-event" :title="'管理员全局设置的当前活动'">
            当前活动 · {{ events.current.name }}
          </span>
          <router-link
            to="/me"
            class="callsign-chip"
            :title="user.showNicknameActive ? `登录呼号：${user.callsign}` : '用户设置'"
          >{{ user.displayName }}</router-link>
          <button class="btn btn-secondary btn-sm" @click="logout">退出</button>
        </div>
      </div>
    </header>

    <main class="app-main">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useUser } from './stores/user'
import { useEvents } from './stores/events'
import { useRouter } from 'vue-router'

const user = useUser()
const events = useEvents()
const router = useRouter()

const historyOpen = ref(false)

// 往期活动下拉：按结束日期倒序（最晚结束的排最上面）
const sortedEvents = computed(() =>
  [...events.events].sort((a, b) =>
    String(b.end_date || '').localeCompare(String(a.end_date || ''))
  )
)

function toggleHistory() {
  historyOpen.value = !historyOpen.value
}

function onDocClick() {
  historyOpen.value = false
}

function logout() {
  user.logout()
  router.push('/login')
}

onMounted(() => {
  if (user.logged) events.load()
  document.addEventListener('click', onDocClick)
})

// 登录态变化时加载活动：登录后顶栏能立即显示「当前活动」，
// 不依赖某个具体页面的 onMounted 兜底加载。
watch(
  () => user.logged,
  (logged) => {
    if (logged && !events.loaded) events.load()
  },
)

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})
</script>

<style scoped>
.app-header {
  background: var(--nav-bg);
  border-bottom: 1px solid var(--nav-bg-2);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header-inner {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 20px;
  min-height: 60px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding-top: 10px;
  padding-bottom: 10px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--nav-text);
  font-weight: 700;
  font-size: 17px;
}

.brand-logo {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--primary);
  color: #262b35;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
}

.nav {
  display: flex;
  gap: 4px;
  flex: 1;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.nav-link {
  padding: 6px 14px;
  border-radius: 8px;
  color: var(--nav-muted);
  font-size: 14px;
  white-space: nowrap;
}

.nav-link:hover {
  background: var(--nav-bg-2);
  color: var(--primary);
}

.nav-link.router-link-active {
  background: var(--nav-bg-2);
  color: var(--primary);
  font-weight: 600;
}

.user-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.event-switch select {
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
  background: var(--bg-card-2);
  color: var(--text);
  cursor: pointer;
}

/* 往期活动下拉 */
.history-dropdown { position: relative; }
.history-btn {
  border: none;
  background: transparent;
  cursor: pointer;
}
.history-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 6px;
  min-width: 200px;
  background: var(--nav-bg);
  border: 1px solid var(--nav-bg-2);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  overflow: hidden;
  z-index: 100;
}
.history-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  font-size: 14px;
  color: var(--nav-text);
  transition: background 0.12s;
}
.history-item:hover { background: var(--nav-bg-2); }
.history-item.current { background: var(--nav-bg-2); }
.history-name { flex: 1; font-weight: 600; }
.history-current-tag {
  font-size: 11px;
  color: #262b35;
  background: var(--primary);
  padding: 2px 8px;
  border-radius: 999px;
}
.history-lock-tag { font-size: 12px; }
.history-empty { padding: 16px; color: var(--nav-muted); font-size: 13px; text-align: center; }

.callsign-chip {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
  background: var(--nav-bg-2);
  padding: 4px 12px;
  border-radius: 999px;
}

.current-event {
  font-size: 13px;
  font-weight: 600;
  color: var(--nav-muted);
  white-space: nowrap;
}

.app-main {
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

@media (max-width: 640px) {
  .header-inner {
    gap: 8px 12px;
    padding: 10px 12px;
  }
  .brand-name {
    font-size: 15px;
  }
  .nav-link {
    padding: 6px 10px;
    font-size: 13px;
  }
  .callsign-chip {
    font-size: 13px;
    padding: 3px 10px;
  }
  .event-switch select {
    font-size: 12px;
    padding: 5px 8px;
  }
}
</style>
