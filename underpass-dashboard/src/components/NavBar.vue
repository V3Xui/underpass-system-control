<script setup>
import { API_URL } from '../services/api'
import { useUnderpassStore } from '../stores/underpassStore'

const store = useUnderpassStore()
const isLocal = API_URL.includes('localhost')
</script>

<template>
  <nav class="navbar navbar-dark bg-dark mb-4 shadow-sm">
    <div class="container d-flex flex-wrap justify-content-between align-items-center gap-2">
      <span class="navbar-brand mb-0 h1">
        <i class="bi bi-signpost-split-fill me-2 text-warning"></i>Underpass System Control
      </span>

      <div class="d-flex align-items-center gap-2">
        <span class="badge" :class="store.isOnline ? 'text-bg-success' : 'text-bg-danger'">
          <i class="bi" :class="store.isOnline ? 'bi-wifi' : 'bi-wifi-off'"></i>
          ESP32: {{ store.deviceStatus.toUpperCase() }}
        </span>

        <span class="badge" :class="isLocal ? 'text-bg-warning' : 'text-bg-info'">
          <i class="bi" :class="isLocal ? 'bi-laptop' : 'bi-cloud-check'"></i>
          {{ isLocal ? 'Local API' : 'Vercel API' }}
        </span>
      </div>
    </div>
  </nav>
</template>