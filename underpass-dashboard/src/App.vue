<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useUnderpassStore } from './stores/underpassStore'
import NavBar from './components/NavBar.vue'
import FloodMonitorCard from './components/FloodMonitorCard.vue'
import GateControlCard from './components/GateControlCard.vue'
import LightControlCard from './components/LightControlCard.vue'
import AnalyticsPanel from './components/AnalyticsPanel.vue'

const store = useUnderpassStore()
const activeTab = ref('control') // 'control' | 'analytics'
let pollTimer = null

onMounted(() => {
  store.fetchTelemetry()
  pollTimer = setInterval(() => {
    store.fetchTelemetry()
  }, 2000)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<template>
  <NavBar />

  <main class="container pb-5">
    <div v-if="store.error" class="alert alert-danger alert-dismissible">
      <i class="bi bi-exclamation-triangle-fill me-2"></i>{{ store.error }}
      <button type="button" class="btn-close" @click="store.error = ''"></button>
    </div>

    <!-- Section Tabs -->
    <ul class="nav nav-pills mb-4 bg-white p-2 rounded shadow-sm border">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          :class="{ active: activeTab === 'control' }"
          @click="activeTab = 'control'"
        >
          Control Panel
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link"
          :class="{ active: activeTab === 'analytics' }"
          @click="activeTab = 'analytics'"
        >
          Analytics & Predictions
          <span
            v-if="store.predictions.actionableCount > 0"
            class="badge rounded-pill text-bg-danger ms-1"
          >
            {{ store.predictions.actionableCount }}
          </span>
        </button>
      </li>
    </ul>

    <!-- Tab 1: Existing Control Cards -->
    <div v-show="activeTab === 'control'" class="row g-4">
      <div class="col-lg-12">
        <FloodMonitorCard />
      </div>
      <div class="col-md-6">
        <GateControlCard />
      </div>
      <div class="col-md-6">
        <LightControlCard />
      </div>
    </div>

    <!-- Tab 2: Analytics & Predictions -->
    <div v-show="activeTab === 'analytics'">
      <AnalyticsPanel />
    </div>
  </main>
</template>