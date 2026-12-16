import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_THEME_PREFS } from '../config/themes';
import authService from '../services/authService';
import {
  applyThemePreferences,
  normalizeThemePreferences,
  readStoredThemePreferences,
  writeStoredThemePreferences
} from '../utils/themeUtils';

const SYNC_DEBOUNCE_MS = 450;

/**
 * Gerencia o tema visual e as camadas de customização no HTML, localStorage e Supabase.
 */
export function useTheme({ currentUser, userProfile, onThemeSaved }) {
  const [themePrefs, setThemePrefs] = useState(() => readStoredThemePreferences());

  const themePrefsRef = useRef(themePrefs);
  themePrefsRef.current = themePrefs;
  const saveTimerRef = useRef(null);
  const saveVersionRef = useRef(0);
  const inFlightSavesRef = useRef(0);
  const currentUserIdRef = useRef(currentUser?.id || null);
  currentUserIdRef.current = currentUser?.id || null;

  // Aplica no <html> e persiste localmente a cada mudança (efeito puro fora de render/setState)
  useEffect(() => {
    applyThemePreferences(themePrefs);
    writeStoredThemePreferences(themePrefs, currentUserIdRef.current);
  }, [themePrefs]);

  // Limpa timer de debounce ao desmontar
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Sincroniza preferências salvas na conta assim que o perfil carrega (ignora eco enquanto há salvamento local em voo)
  const profilePrefsJson = JSON.stringify(userProfile?.theme_preferences || {});
  useEffect(() => {
    if (!currentUser?.id) return;
    if (saveTimerRef.current || inFlightSavesRef.current > 0) return;

    const storedLocal = readStoredThemePreferences(currentUser.id);
    let parsedRemote = null;
    try {
      const candidate = JSON.parse(profilePrefsJson);
      if (candidate && typeof candidate === 'object' && Object.keys(candidate).length > 0) {
        parsedRemote = candidate;
      }
    } catch {
      parsedRemote = null;
    }

    const resolved = parsedRemote
      ? normalizeThemePreferences(parsedRemote, userProfile?.theme || storedLocal.preset)
      : normalizeThemePreferences(
          { ...storedLocal, preset: userProfile?.theme || storedLocal.preset },
          userProfile?.theme || storedLocal.preset
        );

    setThemePrefs(resolved);
    writeStoredThemePreferences(resolved, currentUser.id);
  }, [currentUser?.id, userProfile?.theme, profilePrefsJson]);

  const scheduleCloudSave = useCallback(
    (nextPrefs) => {
      const uid = currentUserIdRef.current;
      if (!uid) return;

      const version = ++saveVersionRef.current;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        saveTimerRef.current = null;
        inFlightSavesRef.current += 1;
        try {
          await authService.updateThemePreferences(uid, nextPrefs);
          if (saveVersionRef.current === version && currentUserIdRef.current === uid) {
            onThemeSaved?.(nextPrefs.preset, nextPrefs);
          }
        } catch (err) {
          console.warn('Erro ao salvar preferências de tema na conta:', err);
        } finally {
          inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1);
        }
      }, SYNC_DEBOUNCE_MS);
    },
    [onThemeSaved]
  );

  // Atualiza uma ou mais camadas de customização (sem side-effects dentro do updater de setState)
  const handleUpdateThemePrefs = useCallback(
    (patch) => {
      const prev = themePrefsRef.current;
      const next = normalizeThemePreferences({ ...prev, ...patch }, prev.preset);
      themePrefsRef.current = next;
      setThemePrefs(next);
      scheduleCloudSave(next);
    },
    [scheduleCloudSave]
  );

  // Atalho compatível para trocar apenas o tema base (preset)
  const handleThemeChange = useCallback(
    (newPreset) => {
      handleUpdateThemePrefs({ preset: newPreset });
    },
    [handleUpdateThemePrefs]
  );

  // Restaura todas as personalizações mantendo o tema base atual (ou volta ao clássico)
  const handleResetThemePrefs = useCallback(
    (keepCurrentPreset = true) => {
      const prev = themePrefsRef.current;
      const next = normalizeThemePreferences(
        { ...DEFAULT_THEME_PREFS, preset: keepCurrentPreset ? prev.preset : DEFAULT_THEME_PREFS.preset },
        DEFAULT_THEME_PREFS.preset
      );
      themePrefsRef.current = next;
      setThemePrefs(next);
      scheduleCloudSave(next);
    },
    [scheduleCloudSave]
  );

  // Volta para o padrão visual ao deslogar
  const resetTheme = useCallback(() => {
    saveVersionRef.current += 1;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const defaults = { ...DEFAULT_THEME_PREFS };
    themePrefsRef.current = defaults;
    setThemePrefs(defaults);
    writeStoredThemePreferences(defaults, null);
  }, []);

  return {
    userTheme: themePrefs.preset,
    themePrefs,
    handleThemeChange,
    handleUpdateThemePrefs,
    handleResetThemePrefs,
    resetTheme
  };
}
