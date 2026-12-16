import ConnectionStatusIndicator from '../../components/ConnectionStatusIndicator';
import MatchBar from './MatchBar';
import TurnTrackerBar from './TurnTrackerBar';

/**
 * Cabeçalho unificado da sala (faixa compacta mobile + HUD completo desktop +
 * barra de partida/turnos + seletor de visualização Ficha / Mapa / Dividido).
 */
const RoomHeaderHud = ({
  roomId,
  roomName,
  masterName,
  hudBorderClass,
  matchStatus,
  turnState,
  alivePlayersCount,
  readyPlayersCount,
  connectedPlayersCount,
  allReadyInLobby,
  isInMatch,
  isAlive,
  canQuickPass,
  quickTurnBusy,
  mobileHudExpanded,
  onToggleMobileHud,
  onExpandMobileHud,
  onQuickPassTurn,
  hasSeenGuide,
  onOpenQuickGuide,
  copiedCode,
  onCopyRoomId,
  copiedLink,
  onCopyInviteLink,
  onRequestLeave,
  onMatchUpdate,
  onPlayerRevived,
  onTurnUpdated,
  activeMainTab,
  internalView,
  onSelectMainTab,
  localization = {}
}) => {
  return (
    <>
      <header className={`kod-card overflow-hidden mb-2.5 border ${hudBorderClass}`}>
        {/* MOBILE: Faixa ultra-compacta de 1 linha (~44px) — expande tudo ao tocar em ▾ */}
        <div className="flex md:hidden items-center justify-between gap-2 px-2.5 py-1.5">
          <button
            type="button"
            onClick={onToggleMobileHud}
            className="flex-1 min-w-0 flex items-center gap-1.5 text-left bg-transparent border-0 p-0"
            aria-expanded={mobileHudExpanded}
          >
            {matchStatus === 'in_progress' ? (
              <>
                <span className="kod-badge bg-kod-surface border border-kod-border text-kod-main text-[11px] shrink-0">
                  R{turnState.turnNumber}
                </span>
                {turnState.isMyTurn ? (
                  <span className="font-bold text-kod-success text-xs truncate">🎯 SUA VEZ!</span>
                ) : (
                  <span className="text-xs text-kod-main truncate">
                    ⏳ <strong className="text-kod-info">{turnState.currentTurnPlayer?.name || '...'}</strong>
                  </span>
                )}
                <span className="kod-badge bg-kod-sec text-kod-main text-[10px] shrink-0">
                  🟢{alivePlayersCount}
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-white text-xs truncate">{roomName}</span>
                <span
                  className={`kod-badge text-[10px] shrink-0 ${
                    allReadyInLobby ? 'bg-kod-success text-white' : 'bg-kod-sec text-kod-main'
                  }`}
                >
                  {readyPlayersCount}/{connectedPlayersCount} prontos
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <ConnectionStatusIndicator showDetails={false} localization={localization} />
            {matchStatus === 'in_progress' && canQuickPass && !mobileHudExpanded && (
              <button
                type="button"
                disabled={quickTurnBusy}
                onClick={onQuickPassTurn}
                className={`kod-btn py-1 px-2 text-[11px] font-bold ${
                  turnState.isMyTurn ? 'kod-btn-success' : 'kod-btn-secondary'
                }`}
              >
                {quickTurnBusy ? '⏳' : '⏭️ Passar'}
              </button>
            )}

            {matchStatus === 'in_progress' && isInMatch && !isAlive && !mobileHudExpanded && (
              <button
                type="button"
                onClick={onExpandMobileHud}
                className="kod-btn py-1 px-2 text-[11px] font-bold kod-btn-outline border-kod-success text-kod-success"
                title="Abrir opção de Ressuscitar"
                aria-label="Abrir opção de Ressuscitar"
              >
                ✨
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMobileHud}
              aria-expanded={mobileHudExpanded}
              className={`kod-btn py-1 px-2 text-xs ${
                allReadyInLobby && !matchStatus && !mobileHudExpanded
                  ? 'kod-btn-success font-bold'
                  : 'kod-btn-secondary'
              }`}
              title={mobileHudExpanded ? 'Recolher painel da sala' : 'Expandir opções da sala'}
            >
              {mobileHudExpanded ? '▲' : allReadyInLobby && !matchStatus ? '🏁 ▾' : '▾ Sala'}
            </button>
          </div>
        </div>

        {/* CONTEÚDO COMPLETO DO HUD (sempre visível no Desktop; retrátil no Mobile) */}
        <div className={mobileHudExpanded ? 'block' : 'hidden md:block'}>
          <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-t border-kod-border md:border-t-0">
            <div className="text-left min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-white m-0 truncate leading-snug">
                {roomName}
              </h1>
              <small className="block text-xs text-kod-muted">
                {localization['UI.Room.Master'] || 'Anfitrião'}: {masterName} •{' '}
                {localization['UI.Room.Players'] || 'Jogadores'}: {connectedPlayersCount}
              </small>
            </div>

            <nav className="flex items-center gap-1.5 flex-wrap" aria-label="Ações da sala">
              <span className="hidden md:inline-flex">
                <ConnectionStatusIndicator showDetails={false} localization={localization} />
              </span>
              <button
                type="button"
                onClick={onOpenQuickGuide}
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-info/60 text-kod-info hover:bg-kod-info/15 px-2.5 relative"
                title="Abrir guia rápido da mesa"
              >
                <span>❓ Guia</span>
                {!hasSeenGuide && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] animate-pulse"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={onCopyRoomId}
                className="kod-btn kod-btn-sm kod-btn-outline font-bold px-2.5"
                title={localization['UI.Room.CopyRoomId'] || 'Clique para copiar o código da sala'}
              >
                {copiedCode ? '✅' : '📋'} {roomId}
              </button>
              <button
                type="button"
                onClick={onCopyInviteLink}
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15 font-bold px-2.5"
                title="Copiar link direto para entrar nesta sala"
              >
                {copiedLink ? '✅ Link' : '🔗 Convidar'}
              </button>
              <button
                type="button"
                onClick={onRequestLeave}
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 px-2.5"
              >
                {localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}
              </button>
            </nav>
          </div>

          <MatchBar onMatchUpdate={onMatchUpdate} onPlayerRevived={onPlayerRevived} />
          <TurnTrackerBar onTurnUpdated={onTurnUpdated} />
        </div>
      </header>

      {/* Barra de Navegação Principal: Ficha | Mapa | Dividido */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
        <nav className="inline-flex items-center gap-1.5" aria-label="Modo de visualização da sala">
          <button
            type="button"
            className={`kod-btn py-1 px-3 text-xs sm:text-sm font-bold ${
              activeMainTab === 'character' ? 'kod-btn-primary' : 'kod-btn-secondary'
            }`}
            onClick={() => onSelectMainTab('character')}
            aria-pressed={activeMainTab === 'character'}
          >
            🎭 {internalView === 'sheet' ? 'Ficha' : 'Personagem'}
          </button>

          <button
            type="button"
            className={`kod-btn py-1 px-3 text-xs sm:text-sm font-bold ${
              activeMainTab === 'map' ? 'kod-btn-primary' : 'kod-btn-secondary'
            }`}
            onClick={() => onSelectMainTab('map')}
            aria-pressed={activeMainTab === 'map'}
          >
            🗺️ Mapa
          </button>

          <button
            type="button"
            className={`kod-btn py-1 px-3 text-xs sm:text-sm font-bold ${
              activeMainTab === 'split' ? 'kod-btn-primary' : 'kod-btn-secondary'
            }`}
            onClick={() => onSelectMainTab('split')}
            aria-pressed={activeMainTab === 'split'}
            title="Visualizar Mapa e Ficha ao mesmo tempo"
          >
            ◫ Dividido
          </button>
        </nav>
      </div>
    </>
  );
};

export default RoomHeaderHud;
