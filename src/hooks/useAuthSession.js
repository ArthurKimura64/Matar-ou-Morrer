import { useCallback, useEffect, useRef, useState } from 'react';
import authService from '../services/authService';

/**
 * Gerencia a sessão de login, checagem de banimento e carregamento do perfil.
 */
export function useAuthSession({ showToast, onPasswordRecovery } = {}) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const activeUserIdRef = useRef(null);
  const profileFetchRef = useRef({ userId: null, promise: null });

  const loadProfile = useCallback(async (userId, retries = 1) => {
    if (!userId) return null;
    if (profileFetchRef.current.userId === userId && profileFetchRef.current.promise) {
      return profileFetchRef.current.promise;
    }

    const promise = (async () => {
      for (let attempt = 0; attempt < retries; attempt++) {
        if (activeUserIdRef.current !== userId) return null;
        try {
          const profile = await authService.getProfile(userId);
          if (activeUserIdRef.current !== userId) return null;
          setUserProfile(profile);
          return profile;
        } catch (err) {
          if (attempt < retries - 1) {
            await new Promise((r) => setTimeout(r, 500));
          } else {
            console.warn('Perfil ainda não disponível:', err);
          }
        }
      }
      return null;
    })().finally(() => {
      if (profileFetchRef.current.promise === promise) {
        profileFetchRef.current = { userId: null, promise: null };
      }
    });

    profileFetchRef.current = { userId, promise };
    return promise;
  }, []);

  useEffect(() => {
    let isMounted = true;

    const acceptOrRejectSession = async (session, isRecovery = false) => {
      try {
        if (!session?.user) {
          activeUserIdRef.current = null;
          if (isMounted) {
            setCurrentUser(null);
            setUserProfile(null);
          }
          return;
        }

        let banStatus = null;
        try {
          banStatus = await authService.checkBanStatus(session.user.id);
        } catch (banErr) {
          console.warn('Falha ao verificar status de banimento:', banErr);
        }
        if (!isMounted) return;

        if (banStatus?.banned) {
          activeUserIdRef.current = null;
          try {
            await authService.signOut();
          } catch (signOutErr) {
            console.warn('Erro ao encerrar sessão de usuário banido:', signOutErr);
          }
          if (!isMounted) return;
          showToast?.(
            `Sua conta foi banida. Motivo: ${banStatus.reason || 'Não especificado'}`,
            'error',
            6000
          );
          setCurrentUser(null);
          setUserProfile(null);
        } else {
          const alreadyActive = activeUserIdRef.current === session.user.id;
          activeUserIdRef.current = session.user.id;
          if (!alreadyActive) {
            setCurrentUser(session.user);
            loadProfile(session.user.id, 1);
          }
          if (isRecovery) {
            onPasswordRecovery?.();
          }
        }
      } catch (err) {
        console.error('Erro ao validar sessão:', err);
        activeUserIdRef.current = null;
        if (isMounted) {
          setCurrentUser(null);
          setUserProfile(null);
        }
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    };

    // Verifica sessão existente na montagem
    authService
      .getSession()
      .then((session) => acceptOrRejectSession(session, false))
      .catch((err) => {
        console.error('Erro ao obter sessão inicial:', err);
        activeUserIdRef.current = null;
        if (isMounted) {
          setCurrentUser(null);
          setUserProfile(null);
          setAuthLoading(false);
        }
      });

    // Escuta mudanças futuras (login, logout, alteração e recuperação de senha)
    const {
      data: { subscription }
    } = authService.onAuthStateChange((event, session) => {
      if (!isMounted || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
      acceptOrRejectSession(session, event === 'PASSWORD_RECOVERY');
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [loadProfile, showToast, onPasswordRecovery]);

  const handleAuthSuccess = useCallback(
    (user) => {
      activeUserIdRef.current = user?.id || null;
      setCurrentUser(user);
      // 3 tentativas para dar tempo do trigger do banco criar o perfil de contas novas
      if (user?.id) {
        loadProfile(user.id, 3);
      }
    },
    [loadProfile]
  );

  const clearAuthState = useCallback(() => {
    activeUserIdRef.current = null;
    setCurrentUser(null);
    setUserProfile(null);
  }, []);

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
