import BaseModal from '../../components/BaseModal';

const GUIDE_SEEN_KEY = 'kod_room_guide_seen_v1';

export function hasSeenRoomGuide() {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markRoomGuideSeen() {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, 'true');
  } catch {
    /* ignora erro de storage */
  }
}

const RoomQuickGuideModal = ({ show, onClose }) => (
  <BaseModal
    show={show}
    onClose={onClose}
    title="❓ Guia Rápido da Mesa"
    subtitle="Resumo dos painéis, símbolos das cartas e combate"
    borderVariant="info"
    size="lg"
    footer={
      <button type="button" className="kod-btn kod-btn-sm kod-btn-primary px-4" onClick={onClose}>
        Entendi!
      </button>
    }
  >
    <div className="space-y-4 text-xs sm:text-sm text-kod-main">
      <section className="rounded-kod-btn bg-kod-surface border border-kod-border p-3.5 space-y-2">
        <h3 className="text-sm font-bold text-kod-accent m-0">1. Gavetas Laterais (ou Barra Inferior no Celular)</h3>
        <ul className="list-none p-0 m-0 space-y-1.5 text-xs">
          <li>
            <strong>👁️ Mesa:</strong> exibe as cartas que os jogadores revelaram publicamente.
          </li>
          <li>
            <strong>⚔️ Combate:</strong> inicie ataques, escolha armas de defesa, role os dados e adicione ataques de
            oportunidade.
          </li>
          <li>
            <strong>👥 Jogadores:</strong> acompanhe vida, abates e status de todos na sala (o anfitrião também gerencia
            eliminações e ressurreições aqui).
          </li>
          <li>
            <strong>📜 Histórico & Dados:</strong> consulte tudo o que aconteceu na mesa e jogue dados rápidos{' '}
            <code>d4–d20</code>.
          </li>
        </ul>
      </section>

      <section className="rounded-kod-btn bg-kod-surface border border-kod-border p-3.5 space-y-2">
        <h3 className="text-sm font-bold text-kod-success m-0">2. Ficha, Olho (👁️) e Janelas P / A / D</h3>
        <ul className="list-none p-0 m-0 space-y-1.5 text-xs">
          <li>
            <strong>👁️ Mostrar na Mesa:</strong> revela a carta para todos; cartas sem o olho ativo permanecem privadas
            só para você.
          </li>
          <li>
            <strong className="text-kod-success">(P)</strong> — Use no <strong>seu turno</strong>, fora de combate.
          </li>
          <li>
            <strong className="text-kod-warning">(A)</strong> — Use em combate, <strong>antes</strong> do inimigo rolar
            os dados.
          </li>
          <li>
            <strong className="text-kod-info">(D)</strong> — Use em combate, <strong>depois</strong> do inimigo rolar os
            dados.
          </li>
          <li>
            <strong>✅ Só disponíveis:</strong> filtre rapidamente sua ficha para esconder cartas já gastas ou
            bloqueadas.
          </li>
        </ul>
      </section>

      <section className="rounded-kod-btn bg-kod-surface border border-kod-border p-3.5 space-y-2">
        <h3 className="text-sm font-bold text-kod-warning m-0">3. Símbolos do Combate & Mapa</h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="kod-badge bg-kod-card-inner border border-kod-border">🎲 Quantidade de dados (d6)</span>
          <span className="kod-badge bg-kod-card-inner border border-kod-border">
            ⚡ Tempo de Carga (menor ataca mais vezes)
          </span>
          <span className="kod-badge bg-kod-card-inner border border-kod-border">💥 Dano da arma/ataque</span>
        </div>
        <p className="text-xs text-kod-muted m-0">
          No <strong>🗺️ Mapa</strong> (ou modo <strong>◫ Dividido</strong>), arraste seu pino para mover no tabuleiro e
          use a barra flutuante para zoom, rotação, marcadores ou tela cheia.
        </p>
      </section>
    </div>
  </BaseModal>
);

export default RoomQuickGuideModal;
