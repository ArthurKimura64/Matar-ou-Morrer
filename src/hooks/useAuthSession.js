import { useCallback, useEffect, useState } from "react"
import authService from "../services/authService"

/**
 * Gerencia a sessão de login, checagem de banimento e carregamento do perfil.
 */
export function useAuthSession({ showToast, onPasswordRecovery } = {}) {
  const [currentUser, setCurrentUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const loadProfile = useCallback(async (userId, retries = 1) => {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const profile = await authService.getProfile(userId)
        setUserProfile(profile)
        return profile
      } catch (err) {
        if (attempt < retries - 1) {
          await new Promise((r) => setTimeout(r, 500))
        } else {
          console.warn("Perfil ainda não disponível:", err)
        }
      }
    }
    return null
  }, [])

  useEffect(() => {
    let isMounted = true

    const acceptOrRejectSession = async (session, isRecovery = false) => {
      if (!session?.user) {
        if (isMounted) {
          setCurrentUser(null)
          setUserProfile(null)
          setAuthLoading(false)
        }
        return
      }

      const banStatus = await authService.checkBanStatus(session.user.id)
      if (!isMounted) return

      if (banStatus?.banned) {
        await authService.signOut()
        showToast?.(`Sua conta foi banida. Motivo: ${banStatus.reason || "Não especificado"}`, "error", 6000)
        setCurrentUser(null)
        setUserProfile(null)
      } else {
        setCurrentUser(session.user)
        loadProfile(session.user.id, 1)
        if (isRecovery) {
          onPasswordRecovery?.()
        }
      }
      setAuthLoading(false)
    }

    // Verifica sessão existente na montagem
    authService.getSession().then((session) => acceptOrRejectSession(session, false))

    // Escuta mudanças futuras (login, logout, alteração e recuperação de senha)
    const {
      data: { subscription }
    } = authService.onAuthStateChange((event, session) => {
      if (!isMounted || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return
      acceptOrRejectSession(session, event === "PASSWORD_RECOVERY")
    })

    return () => {
      isMounted = false
      subscription?.unsubscribe()
    }
  }, [loadProfile, showToast, onPasswordRecovery])

  const handleAuthSuccess = useCallback(
    (user) => {
      setCurrentUser(user)
      // 3 tentativas para dar tempo do trigger do banco criar o perfil de contas novas
      loadProfile(user.id, 3)
    },
    [loadProfile]
  )

  const clearAuthState = useCallback(() => {
    setCurrentUser(null)
    setUserProfile(null)
  }, [])

  const updateProfileThemeLocally = useCallback((newTheme, newPreferences = undefined) => {
    setUserProfile((prev) =>
      prev ?
        {
          ...prev,
          theme: newTheme,
          ...(newPreferences !== undefined ? { theme_preferences: newPreferences } : {})
        }
      : prev
    )
  }, [])

  return {
    currentUser,
    userProfile,
    authLoading,
    handleAuthSuccess,
    clearAuthState,
    updateProfileThemeLocally
  }
}
