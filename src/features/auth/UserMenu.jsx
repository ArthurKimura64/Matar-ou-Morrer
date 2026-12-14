import React, { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import authService from '../../services/authService';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { AVAILABLE_THEMES, DEFAULT_THEME_PREFS } from '../../config/themes';
import { hasCustomThemeOverrides } from '../../utils/themeUtils';
import { isTestEnvironment } from '../admin-tests/testEnv';

const ThemeStudioModal = lazy(() => import('../theme/ThemeStudioModal'));

const MENU_ITEM_BASE =
  'w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-kod-btn text-sm font-medium transition-colors border border-transparent';

const UserMenu = ({
  user,
  profile,
  onLogout,
  onNavigate,
  onChangePassword,
  currentTheme = 'classic',
  themePrefs = null,
  onThemeChange,
  onUpdateThemePrefs,
  onResetThemePrefs,
  localization = {}
}) => {
  const [open, setOpen] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const menuRef = useRef(null);
  const canOpenTestLab = isAdmin && isTestEnvironment();

  const closeMenu = useCallback(() => setOpen(false), []);
  const closeThemeModal = useCallback(() => setShowThemeModal(false), []);

  useEscapeKey(open && !showThemeModal, closeMenu);

  useEffect(() => {
    if (user) {
      authService.checkIsAdmin().then(setIsAdmin);
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    try {
      await authService.signOut();
      onLogout();
    } catch (err) {
      console.error('Erro ao sair:', err);
    }
  };

  const resolvedPrefs = themePrefs || { ...DEFAULT_THEME_PREFS, preset: currentTheme };
  const activeThemeObj = AVAILABLE_THEMES.find((t) => t.id === resolvedPrefs.preset) || AVAILABLE_THEMES[0];
  const badgeAccent = resolvedPrefs.accent || activeThemeObj.accent;
  const isCustomized = hasCustomThemeOverrides(resolvedPrefs);

  const handleUpdatePrefs = useCallback(
    (patch) => {
      if (onUpdateThemePrefs) {
        onUpdateThemePrefs(patch);
      } else if (patch?.preset && onThemeChange) {
        onThemeChange(patch.preset);
      }
    },
    [onUpdateThemePrefs, onThemeChange]
  );

  const displayName =
    profile?.display_name ||
    user?.user_metadata?.display_name ||
    user?.email?.split('@')[0] ||
    localization['UI.Common.DefaultPlayer'] ||
    'Jogador';

  return (
    <>
      <div ref={menuRef} className="relative inline-block">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline flex items-center gap-2"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((prev) => !prev)}
        >
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" width="24" height="24" className="rounded-full object-cover" />
          ) : (
            <span aria-hidden="true">👤</span>
          )}
          <span className="hidden md:inline max-w-[160px] truncate">{displayName}</span>
          <small aria-hidden="true">▾</small>
        </button>

        {open && (
          <div
            role="menu"
            className="kod-card absolute right-0 top-full mt-1.5 min-w-[250px] z-50 p-2 shadow-2xl space-y-1 animate-[fadeIn_0.12s_ease-out]"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-kod-border">
              <small className="block text-[11px] text-kod-muted">
                {localization['UI.Menu.LoggedAs'] || 'Logado como'}
              </small>
              <div className="text-sm font-bold text-white truncate">{displayName}</div>
            </div>

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={() => {
                setOpen(false);
                setShowThemeModal(true);
              }}
            >
              <span>🎨 {localization['UI.Menu.ThemeStudio'] || 'Tema & Aparência'}</span>
              <span
                className="kod-badge text-[11px]"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.07)',
                  border: `1px solid ${badgeAccent}`,
                  color: badgeAccent
                }}
              >
                {activeThemeObj.icon} {activeThemeObj.label.split(' ')[0]}
                {isCustomized ? ' ✨' : ''}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={() => {
                setOpen(false);
                onNavigate('profile');
              }}
            >
              <span>{localization['UI.Menu.MyProfile'] || '📊 Meu Perfil'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={() => {
                setOpen(false);
                onNavigate('ranking');
              }}
            >
              <span>{localization['UI.Menu.Ranking'] || '🏆 Ranking'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={() => {
                setOpen(false);
                onNavigate('stats');
              }}
            >
              <span>🌍 Estatísticas Globais</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={() => {
                setOpen(false);
                onChangePassword?.();
              }}
            >
              <span>{localization['UI.Menu.ChangePassword'] || '🔐 Mudar Senha'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                role="menuitem"
                className={`${MENU_ITEM_BASE} text-kod-warning hover:bg-kod-warning/15`}
                onClick={() => {
                  setOpen(false);
                  onNavigate('admin');
                }}
              >
                <span>{localization['UI.Menu.AdminPanel'] || '⚙️ Painel Admin'}</span>
              </button>
            )}

            {canOpenTestLab && (
              <button
                type="button"
                role="menuitem"
                className={`${MENU_ITEM_BASE} text-kod-info hover:bg-kod-info/15`}
                onClick={() => {
                  setOpen(false);
                  onNavigate('admin-tests');
                }}
              >
                <span>🧪 Laboratório de Testes</span>
              </button>
            )}

            <div className="border-t border-kod-border my-1" />

            <button
              type="button"
              role="menuitem"
              className={`${MENU_ITEM_BASE} text-kod-danger hover:bg-kod-danger/15`}
              onClick={handleLogout}
            >
              <span>{localization['UI.Menu.Logout'] || '🚪 Sair'}</span>
            </button>
          </div>
        )}
      </div>

      {showThemeModal && (
        <Suspense fallback={null}>
          <ThemeStudioModal
            show={showThemeModal}
            onClose={closeThemeModal}
            displayName={displayName}
            themePrefs={resolvedPrefs}
            onUpdatePrefs={handleUpdatePrefs}
            onResetPrefs={onResetThemePrefs}
          />
        </Suspense>
      )}
    </>
  );
};

export default UserMenu;