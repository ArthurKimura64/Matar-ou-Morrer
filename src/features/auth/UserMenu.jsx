import React, { useState, useRef, useEffect, useCallback, lazy, Suspense } from "react"
import authService from "../../services/authService"
import { useEscapeKey } from "../../hooks/useEscapeKey"
import { AVAILABLE_THEMES, DEFAULT_THEME_PREFS } from "../../config/themes"
import { hasCustomThemeOverrides } from "../../utils/themeUtils"
import { isTestEnvironment } from "../admin-tests/testEnv"

const ThemeStudioModal = lazy(() => import("../theme/ThemeStudioModal"))

const UserMenu = ({
  user,
  profile,
  onLogout,
  onNavigate,
  onChangePassword,
  currentTheme = "classic",
  themePrefs = null,
  onThemeChange,
  onUpdateThemePrefs,
  onResetThemePrefs,
  localization = {}
}) => {
  const [open, setOpen] = useState(false)
  const [showThemeModal, setShowThemeModal] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const menuRef = useRef(null)
  const canOpenTestLab = isAdmin && isTestEnvironment()

  const closeMenu = useCallback(() => setOpen(false), [])
  const closeThemeModal = useCallback(() => setShowThemeModal(false), [])

  useEscapeKey(open && !showThemeModal, closeMenu)

  useEffect(() => {
    if (user) {
      authService.checkIsAdmin().then(setIsAdmin)
    }
  }, [user])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleLogout = async () => {
    setOpen(false)
    try {
      await authService.signOut()
      onLogout()
    } catch (err) {
      console.error("Erro ao sair:", err)
    }
  }

  const resolvedPrefs = themePrefs || { ...DEFAULT_THEME_PREFS, preset: currentTheme }
  const activeThemeObj = AVAILABLE_THEMES.find((t) => t.id === resolvedPrefs.preset) || AVAILABLE_THEMES[0]
  const badgeAccent = resolvedPrefs.accent || activeThemeObj.accent
  const isCustomized = hasCustomThemeOverrides(resolvedPrefs)

  const handleUpdatePrefs = useCallback(
    (patch) => {
      if (onUpdateThemePrefs) {
        onUpdateThemePrefs(patch)
      } else if (patch?.preset && onThemeChange) {
        onThemeChange(patch.preset)
      }
    },
    [onUpdateThemePrefs, onThemeChange]
  )

  const displayName =
    profile?.display_name || user?.user_metadata?.display_name || user?.email?.split("@")[0] || localization["UI.Common.DefaultPlayer"] || "Jogador"

  return (
    <>
      <div ref={menuRef} style={{ position: "relative", display: "inline-block" }}>
        <button
          type="button"
          className="btn btn-outline-light btn-sm d-flex align-items-center gap-2"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen(!open)}
        >
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" width="24" height="24" className="rounded-circle" />
          ) : (
            <span aria-hidden="true">👤</span>
          )}
          <span className="d-none md:d-inline">{displayName}</span>
          <small aria-hidden="true">▾</small>
        </button>

        {open && (
          <div
            role="menu"
            className="card bg-dark border-secondary shadow"
            style={{
              position: "absolute",
              right: 0,
              top: "100%",
              marginTop: "6px",
              minWidth: "240px",
              zIndex: 1050
            }}
          >
            <div className="card-body p-2">
              <div className="px-2 py-1 mb-2 border-bottom border-secondary">
                <small className="text-secondary">{localization["UI.Menu.LoggedAs"] || "Logado como"}</small>
                <div className="text-light fw-bold text-truncate">{displayName}</div>
              </div>

              <button
                type="button"
                role="menuitem"
                className="btn btn-sm btn-outline-light w-100 text-start mb-1 d-flex justify-content-between align-items-center"
                onClick={() => {
                  setOpen(false)
                  setShowThemeModal(true)
                }}
              >
                <span>🎨 {localization["UI.Menu.ThemeStudio"] || "Tema & Aparência"}</span>
                <span
                  className="badge"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.08)",
                    border: `1px solid ${badgeAccent}`,
                    color: badgeAccent,
                    fontSize: "0.7rem"
                  }}
                >
                  {activeThemeObj.icon} {activeThemeObj.label.split(" ")[0]}
                  {isCustomized ? " ✨" : ""}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="btn btn-sm btn-outline-light w-100 text-start mb-1"
                onClick={() => {
                  setOpen(false)
                  onNavigate("profile")
                }}
              >
                {localization["UI.Menu.MyProfile"] || "📊 Meu Perfil"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="btn btn-sm btn-outline-light w-100 text-start mb-1"
                onClick={() => {
                  setOpen(false)
                  onNavigate("ranking")
                }}
              >
                {localization["UI.Menu.Ranking"] || "🏆 Ranking"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="btn btn-sm btn-outline-light w-100 text-start mb-1"
                onClick={() => {
                  setOpen(false)
                  onNavigate("stats")
                }}
              >
                🌍 Estatísticas Globais
              </button>
              <button
                type="button"
                role="menuitem"
                className="btn btn-sm btn-outline-light w-100 text-start mb-1"
                onClick={() => {
                  setOpen(false)
                  onChangePassword?.()
                }}
              >
                {localization["UI.Menu.ChangePassword"] || "🔐 Mudar Senha"}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-sm btn-outline-warning w-100 text-start mb-1"
                  onClick={() => {
                    setOpen(false)
                    onNavigate("admin")
                  }}
                >
                  {localization["UI.Menu.AdminPanel"] || "⚙️ Painel Admin"}
                </button>
              )}
              {canOpenTestLab && (
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-sm btn-outline-info w-100 text-start mb-1"
                  onClick={() => {
                    setOpen(false)
                    onNavigate("admin-tests")
                  }}
                >
                  🧪 Laboratório de Testes
                </button>
              )}
              <div className="border-top border-secondary my-1" />
              <button type="button" role="menuitem" className="btn btn-sm btn-outline-danger w-100 text-start" onClick={handleLogout}>
                {localization["UI.Menu.Logout"] || "🚪 Sair"}
              </button>
            </div>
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
  )
}

export default UserMenu