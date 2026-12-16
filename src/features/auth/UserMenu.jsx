import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AVAILABLE_THEMES, DEFAULT_THEME_PREFS } from '../../config/themes';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import authService from '../../services/authService';
import { isSoundAlertsEnabled, playTurnAlert, setSoundAlertsEnabled } from '../../utils/soundAlerts';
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
  const [soundEnabled, setSoundEnabled] = useState(() => isSoundAlertsEnabled());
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
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleToggleSoundAlerts = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundAlertsEnabled(next);
    if (next) {
      playTurnAlert();
    }
  };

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
          <span className="hidden md:inline max-w-40 truncate">{displayName}</span>
          <small aria-hidden="true">▾</small>
        </button>

        {open && (
          <div
            role="menu"
            className="kod-card absolute right-0 top-full mt-1.5 min-w-62.5 z-50 p-2 shadow-2xl space-y-1 animate-[fadeIn_0.12s_ease-out]"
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
              role="menuitemcheckbox"
              aria-checked={soundEnabled}
              className={`${MENU_ITEM_BASE} text-kod-main hover:bg-kod-card-hover`}
              onClick={handleToggleSoundAlerts}
            >
              <span>{soundEnabled ? '🔔 Alertas de Turno/Combate' : '🔕 Alertas de Turno/Combate'}</span>
              <span
                className={`kod-badge text-[10px] ${
                  soundEnabled ? 'bg-kod-success/25 text-kod-success border border-kod-success/60' : 'bg-kod-sec text-kod-muted'
                }`}
              >
                {soundEnabled ? 'Ligado' : 'Mudo'}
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
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs"
              role="status"
              aria-live="polite"
            >
              <div className="kod-card px-5 py-4 flex items-center gap-3">
                <span className="kod-spinner text-kod-accent" aria-hidden="true" />
                <span className="text-sm text-kod-main">Carregando Studio de Aparência...</span>
              </div>
            </div>
          }
        >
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