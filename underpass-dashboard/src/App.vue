<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useUnderpassStore } from './stores/underpassStore'
import NavBar from './components/NavBar.vue'
import FloodMonitorCard from './components/FloodMonitorCard.vue'
import GateControlCard from './components/GateControlCard.vue'
import LightControlCard from './components/LightControlCard.vue'

const store = useUnderpassStore()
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

    <div class="row g-4">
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
  </main>
</template>