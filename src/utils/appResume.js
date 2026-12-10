const listeners = new Set()
let initialized = false
let debounceTimer = null
let lastDispatchedAt = 0

const DEBOUNCE_MS = 350
const COOLDOWN_MS = 1500

function triggerResume(reason) {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    const now = Date.now()
    if (now - lastDispatchedAt < COOLDOWN_MS) return
    lastDispatchedAt = now
    listeners.forEach((fn) => {
      try {
        fn(reason)
      } catch (err) {
        console.warn("Erro ao sincronizar no retorno da aba:", err)
      }
    })
  }, DEBOUNCE_MS)
}

function ensureGlobalListeners() {
  if (initialized || typeof window === "undefined") return
  initialized = true

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") triggerResume("visibility")
  })
  window.addEventListener("online", () => triggerResume("online"))
}

export function subscribeAppResume(callback) {
  if (typeof callback !== "function") return () => {}
  ensureGlobalListeners()
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}