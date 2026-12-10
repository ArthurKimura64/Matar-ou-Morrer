import { useState, useEffect, useCallback, useRef } from "react"
import authService from "../services/authService"
import { DEFAULT_THEME_PREFS } from "../config/themes"
import {
  normalizeThemePreferences,
  applyThemePreferences,
  readStoredThemePreferences,
  writeStoredThemePreferences
} from "../utils/themeUtils"

const SYNC_DEBOUNCE_MS = 450

/**
 * Gerencia o tema visual e as camadas de customização no HTML, localStorage e Supabase.
 */
export function useTheme({ currentUser, userProfile, onThemeSaved }) {
  const [themePrefs, setThemePrefs] = useState(() => {
    const initial = readStoredThemePreferences()
    applyThemePreferences(initial)
    return initial
  })

  const saveTimerRef = useRef(null)
  const currentUserIdRef = useRef(currentUser?.id || null)
  currentUserIdRef.current = currentUser?.id || null

  // Aplica no <html> e persiste localmente a cada mudança
  useEffect(() => {
    applyThemePreferences(themePrefs)
    writeStoredThemePreferences(themePrefs, currentUserIdRef.current)
  }, [themePrefs])

  // Limpa timer de debounce ao desmontar
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [])

  // Sincroniza preferências salvas na conta assim que o perfil carrega
  const profilePrefsKey = JSON.stringify(userProfile?.theme_preferences || {})
  useEffect(() => {
    if (!currentUser?.id) return

    const storedLocal = readStoredThemePreferences(currentUser.id)
    const remotePrefs =
      userProfile?.theme_preferences && Object.keys(userProfile.theme_preferences).length > 0
        ? userProfile.theme_preferences
        : null

    const resolved = remotePrefs
      ? normalizeThemePreferences(remotePrefs, userProfile?.theme || storedLocal.preset)
      : normalizeThemePreferences(
          { ...storedLocal, preset: userProfile?.theme || storedLocal.preset },
          userProfile?.theme || storedLocal.preset
        )

    setThemePrefs(resolved)
    writeStoredThemePreferences(resolved, currentUser.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, userProfile?.theme, profilePrefsKey])

  const scheduleCloudSave = useCallback(
    (nextPrefs) => {
      const uid = currentUserIdRef.current
      if (!uid) return

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(async () => {
        saveTimerRef.current = null
        try {
          await authService.updateThemePreferences(uid, nextPrefs)
          onThemeSaved?.(nextPrefs.preset, nextPrefs)
        } catch (err) {
          console.warn("Erro ao salvar preferências de tema na conta:", err)
        }
      }, SYNC_DEBOUNCE_MS)
    },
    [onThemeSaved]
  )

  // Atualiza uma ou mais camadas de customização
  const handleUpdateThemePrefs = useCallback(
    (patch) => {
      setThemePrefs((prev) => {
        const next = normalizeThemePreferences({ ...prev, ...patch }, prev.preset)
        scheduleCloudSave(next)
        return next
      })
    },
    [scheduleCloudSave]
  )

  // Atalho compatível para trocar apenas o tema base (preset)
  const handleThemeChange = useCallback(
    (newPreset) => {
      handleUpdateThemePrefs({ preset: newPreset })
    },
    [handleUpdateThemePrefs]
  )

  // Restaura todas as personalizações mantendo o tema base atual (ou volta ao clássico)
  const handleResetThemePrefs = useCallback(
    (keepCurrentPreset = true) => {
      setThemePrefs((prev) => {
        const next = normalizeThemePreferences(
          { ...DEFAULT_THEME_PREFS, preset: keepCurrentPreset ? prev.preset : DEFAULT_THEME_PREFS.preset },
          DEFAULT_THEME_PREFS.preset
        )
        scheduleCloudSave(next)
        return next
      })
    },
    [scheduleCloudSave]
  )

  // Volta para o padrão visual ao deslogar
  const resetTheme = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const defaults = { ...DEFAULT_THEME_PREFS }
    setThemePrefs(defaults)
    writeStoredThemePreferences(defaults, null)
  }, [])

  return {
    userTheme: themePrefs.preset,
    themePrefs,
    handleThemeChange,
    handleUpdateThemePrefs,
    handleResetThemePrefs,
    resetTheme
  }
}