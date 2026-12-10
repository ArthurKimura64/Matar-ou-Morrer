import React, { useState, useEffect, useMemo, useCallback } from "react"
import authService from "../../services/authService"
import { useToast } from "../../hooks/useToast"
import ConfirmModal from "../../components/ConfirmModal"
import AdminDashboardTab from "./AdminDashboardTab"
import AdminUsersTab from "./AdminUsersTab"
import AdminRoomsTab from "./AdminRoomsTab"
import AdminMatchesTab from "./AdminMatchesTab"
import { AdminLogsTab, AdminToolsTab } from "./AdminLogsToolsTabs"

const ADMIN_TABS = [
  { id: "dashboard", label: "📊 Dashboard" },
  { id: "users", label: "👥 Usuários" },
  { id: "rooms", label: "🚪 Salas" },
  { id: "matches", label: "🎮 Partidas" },
  { id: "logs", label: "📋 Auditoria" },
  { id: "tools", label: "🧰 Ferramentas" }
]

const AdminPage = ({ user, gameData, localization = {}, onBack }) => {
  const { showToast } = useToast()
  const [authorized, setAuthorized] = useState(false)
  const [checking, setChecking] = useState(true)
  const [activeTab, setActiveTab] = useState("dashboard")
  const [targetUserId, setTargetUserId] = useState(null)
  const [confirmState, setConfirmState] = useState(null)

  useEffect(() => {
    let isMounted = true
    const verify = async () => {
      if (!user?.id) {
        if (isMounted) {
          setAuthorized(false)
          setChecking(false)
        }
        return
      }
      const isAdmin = await authService.checkIsAdmin()
      if (isMounted) {
        setAuthorized(Boolean(isAdmin))
        setChecking(false)
      }
    }
    verify()
    return () => {
      isMounted = false
    }
  }, [user?.id])

  const characterNames = useMemo(() => {
    return (gameData?.ActorDefinitions || [])
      .map((a) => String(localization[`Character.Name.${a.ID}`] ?? a.ID).trim())
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
  }, [gameData, localization])

  const requestConfirm = useCallback((config) => {
    setConfirmState(config)
  }, [])

  const handleOpenUserFromRoom = useCallback((userId) => {
    setTargetUserId(userId)
    setActiveTab("users")
  }, [])

  if (checking) {
    return (
      <section className="container py-5 text-center" aria-label="Verificando permissões">
        <div className="spinner-border text-warning" role="status" />
        <p className="text-light mt-2">Verificando permissões de administrador...</p>
      </section>
    )
  }

  if (!authorized) {
    return (
      <section className="container py-5" aria-label="Acesso negado">
        <article className="card border-danger p-4 text-center mx-auto" style={{ maxWidth: "460px" }}>
          <h1 className="h4 text-danger fw-bold mb-2">🔒 Acesso Negado</h1>
          <p className="text-light small mb-3">
            Sua conta não possui permissão de administrador para acessar este painel.
          </p>
          <button type="button" className="btn btn-outline-light btn-sm" onClick={onBack}>
            ← Voltar ao Jogo
          </button>
        </article>
      </section>
    )
  }

  return (
    <section className="container py-3" aria-label="Painel de Administração">
      <header className="card border-warning mb-3">
        <div className="card-body py-2 px-3 d-flex flex-row justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h1 className="h5 text-warning fw-bold mb-0">⚙️ Painel de Administração</h1>
            <small className="text-muted">Gerenciamento de usuários, salas, partidas e auditoria</small>
          </div>
          <button type="button" className="btn btn-outline-light btn-sm" onClick={onBack}>
            ← Voltar ao Jogo
          </button>
        </div>
      </header>

      <nav className="d-flex gap-2 flex-wrap mb-3" aria-label="Seções do painel administrativo">
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`btn btn-sm ${activeTab === tab.id ? "btn-warning text-dark fw-bold" : "btn-outline-secondary"}`}
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "dashboard" && <AdminDashboardTab showToast={showToast} />}
      {activeTab === "users" && (
        <AdminUsersTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          characterNames={characterNames}
          initialUserId={targetUserId}
          onClearInitialUser={() => setTargetUserId(null)}
        />
      )}
      {activeTab === "rooms" && (
        <AdminRoomsTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          onOpenUser={handleOpenUserFromRoom}
        />
      )}
      {activeTab === "matches" && (
        <AdminMatchesTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          characterNames={characterNames}
        />
      )}
      {activeTab === "logs" && <AdminLogsTab showToast={showToast} />}
      {activeTab === "tools" && (
        <AdminToolsTab showToast={showToast} requestConfirm={requestConfirm} />
      )}

      <ConfirmModal
        show={Boolean(confirmState)}
        title={confirmState?.title || "Confirmar ação"}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirmar"}
        confirmVariant={confirmState?.confirmVariant || "danger"}
        onConfirm={async () => {
          const action = confirmState?.onConfirm
          setConfirmState(null)
          if (action) await action()
        }}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  )
}

export default AdminPage