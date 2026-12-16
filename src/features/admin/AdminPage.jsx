import { useState, useEffect, useMemo, useCallback } from 'react';
import authService from '../../services/authService';
import { useToast } from '../../hooks/useToast';
import ConfirmModal from '../../components/ConfirmModal';
import AdminDashboardTab from './AdminDashboardTab';
import AdminUsersTab from './AdminUsersTab';
import AdminRoomsTab from './AdminRoomsTab';
import AdminMatchesTab from './AdminMatchesTab';
import { AdminLogsTab, AdminToolsTab } from './AdminLogsToolsTabs';

const ADMIN_TABS = [
  { id: 'dashboard', label: '📊 Dashboard' },
  { id: 'users', label: '👥 Usuários' },
  { id: 'rooms', label: '🚪 Salas' },
  { id: 'matches', label: '🎮 Partidas' },
  { id: 'logs', label: '📋 Auditoria' },
  { id: 'tools', label: '🧰 Ferramentas' }
];

const AdminPage = ({ user, gameData, localization = {}, onBack }) => {
  const { showToast } = useToast();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [targetUserId, setTargetUserId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const verify = async () => {
      if (!user?.id) {
        if (isMounted) {
          setAuthorized(false);
          setChecking(false);
        }
        return;
      }
      try {
        const isAdmin = await authService.checkIsAdmin();
        if (isMounted) {
          setAuthorized(Boolean(isAdmin));
        }
      } catch (err) {
        console.error('Erro ao verificar permissão de administrador:', err);
        if (isMounted) {
          setAuthorized(false);
        }
      } finally {
        if (isMounted) {
          setChecking(false);
        }
      }
    };
    verify();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const characterNames = useMemo(() => {
    return (gameData?.ActorDefinitions || [])
      .map((a) => String(localization[`Character.Name.${a.ID}`] ?? a.ID).trim())
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [gameData, localization]);

  const requestConfirm = useCallback((config) => {
    setConfirmState(config);
  }, []);

  const handleOpenUserFromRoom = useCallback((userId) => {
    setTargetUserId(userId);
    setActiveTab('users');
  }, []);

  if (checking) {
    return (
      <section className="max-w-5xl mx-auto py-16 text-center" aria-label="Verificando permissões">
        <div role="status" aria-live="polite">
          <span className="kod-spinner w-7 h-7 text-kod-warning" aria-hidden="true" />
          <p className="text-sm text-kod-main mt-3">Verificando permissões de administrador...</p>
        </div>
      </section>
    );
  }

  if (!authorized) {
    return (
      <section className="max-w-md mx-auto py-16 px-4" aria-label="Acesso negado">
        <article className="kod-card border-2 border-kod-danger p-6 text-center">
          <h1 className="text-lg font-bold text-kod-danger mb-2">🔒 Acesso Negado</h1>
          <p className="text-sm text-kod-main mb-4">
            Sua conta não possui permissão de administrador para acessar este painel.
          </p>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
            ← Voltar ao Jogo
          </button>
        </article>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto py-4 pb-12" aria-label="Painel de Administração">
      <header className="kod-card border-kod-warning/70 px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-kod-warning m-0">⚙️ Painel de Administração</h1>
          <small className="text-xs text-kod-muted">
            Gerenciamento de usuários, salas, partidas e auditoria
          </small>
        </div>
        <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
          ← Voltar ao Jogo
        </button>
      </header>

      <nav className="flex flex-wrap gap-2 mb-4" aria-label="Seções do painel administrativo">
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`kod-btn kod-btn-sm ${
              activeTab === tab.id ? 'kod-btn-warning font-bold' : 'kod-btn-secondary'
            }`}
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'dashboard' && <AdminDashboardTab showToast={showToast} />}
      {activeTab === 'users' && (
        <AdminUsersTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          characterNames={characterNames}
          initialUserId={targetUserId}
          onClearInitialUser={() => setTargetUserId(null)}
        />
      )}
      {activeTab === 'rooms' && (
        <AdminRoomsTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          onOpenUser={handleOpenUserFromRoom}
        />
      )}
      {activeTab === 'matches' && (
        <AdminMatchesTab
          showToast={showToast}
          requestConfirm={requestConfirm}
          characterNames={characterNames}
        />
      )}
      {activeTab === 'logs' && <AdminLogsTab showToast={showToast} />}
      {activeTab === 'tools' && (
        <AdminToolsTab showToast={showToast} requestConfirm={requestConfirm} />
      )}

      <ConfirmModal
        show={Boolean(confirmState)}
        title={confirmState?.title || 'Confirmar ação'}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirmar'}
        confirmVariant={confirmState?.confirmVariant || 'danger'}
        onConfirm={async () => {
          const action = confirmState?.onConfirm;
          setConfirmState(null);
          if (action) await action();
        }}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  );
};

export default AdminPage;
