import { memo, useEffect, useMemo, useRef, useState } from 'react';
import ConnectionStatusIndicator from '../../components/ConnectionStatusIndicator';
import { useRoomLive, useRoomStatic } from '../../context/RoomContext';
import { statsService } from '../../services/statsService';
import PlayerDetailedStatus from './PlayerDetailedStatus';
import SidebarDrawerShell from './SidebarDrawerShell';

const PlayersSidebar = ({
  players: playersProp,
  currentPlayer: currentPlayerProp,
  localization: localizationProp,
  gameData: gameDataProp,
  room: roomProp,
  onKickPlayer = null,
  onEliminatePlayer = null,
  onRevivePlayer = null,
  isOpen: isOpenProp,
  anySidebarOpen = false,
  onToggle,
  onSelectSidebar = null,
  drawerCounts = {},
  matchStatus: matchStatusProp
}) => {
  const staticCtx = useRoomStatic();
  const liveCtx = useRoomLive();
  const players = playersProp ?? liveCtx?.players ?? [];
  const currentPlayer = currentPlayerProp ?? liveCtx?.currentPlayerData;
  const localization = localizationProp ?? staticCtx?.localization ?? {};
  const gameData = gameDataProp ?? staticCtx?.gameData;
  const room = roomProp ?? liveCtx?.roomData ?? null;
  const matchStatus = matchStatusProp !== undefined ? matchStatusProp : (liveCtx?.matchStatus ?? null);

  const [isOpenLocal, setIsOpenLocal] = useState(false);
  const [playersStatsMap, setPlayersStatsMap] = useState({});
  const lastFetchedRef = useRef({ key: '', ts: 0 });
  const isOpen = isOpenProp !== undefined ? isOpenProp : isOpenLocal;

  const toggleSidebar = () => {
    if (onToggle) onToggle();
    else setIsOpenLocal((prev) => !prev);
  };

  const userIdsKey = players
    .map((p) => p.user_id)
    .filter(Boolean)
    .sort()
    .join(',');

  useEffect(() => {
    if (!isOpen) return;

    const userIds = userIdsKey ? userIdsKey.split(',') : [];
    if (userIds.length === 0) return;

    const now = Date.now();
    if (lastFetchedRef.current.key === userIdsKey && now - lastFetchedRef.current.ts < 60000) {
      return;
    }

    let isMounted = true;
    const fetchBriefStats = async () => {
      const res = await statsService.getPlayersBriefStats(userIds);
      if (res.success && isMounted) {
        setPlayersStatsMap(res.map);
        lastFetchedRef.current = { key: userIdsKey, ts: Date.now() };
      }
    };

    fetchBriefStats();
    return () => {
      isMounted = false;
    };
  }, [userIdsKey, isOpen]);

  const isCurrentPlayerMaster = Boolean(room && currentPlayer && room.master_player_id === currentPlayer.id);
  const connectedPlayers = useMemo(() => players.filter((p) => p.is_connected !== false), [players]);

  const visiblePlayers = useMemo(
    () =>
      players.filter(
        (p) => p.is_connected !== false || (matchStatus === 'in_progress' && p.in_match === true)
      ),
    [players, matchStatus]
  );

  const orderedPlayers = useMemo(() => {
    if (matchStatus !== 'in_progress') return visiblePlayers;
    const getPriority = (p) => {
      if (p.in_match === true && p.is_alive !== false && p.is_connected !== false) return 0;
      if (p.in_match === true && p.is_alive !== false && p.is_connected === false) return 1;
      if (p.in_match === true && p.is_alive === false) return 2;
      return 3;
    };
    return [...visiblePlayers].sort((a, b) => getPriority(a) - getPriority(b));
  }, [visiblePlayers, matchStatus]);

  const playerCountLabel = `${connectedPlayers.length} ${
    connectedPlayers.length === 1
      ? localization['UI.Common.PlayerSingular'] || 'jogador'
      : localization['UI.Common.PlayerPlural'] || 'jogadores'
  }`;

  return (
    <SidebarDrawerShell
      id="players"
      isOpen={isOpen}
      anySidebarOpen={anySidebarOpen}
      onToggle={toggleSidebar}
      onSelectSidebar={onSelectSidebar}
      drawerCounts={drawerCounts}
      title={`👥 ${localization['UI.Room.ConnectedPlayers'] || 'Jogadores Conectados'}`}
      subtitle={playerCountLabel}
      accentVariant="primary"
      toggleIcon="👥"
      toggleLabel="Jogadores"
      toggleTitle={
        isOpen
          ? localization['UI.Room.CollapsePlayersList'] || 'Fechar lista de jogadores'
          : `${localization['UI.Room.ExpandPlayersList'] || 'Abrir lista de jogadores'} (${playerCountLabel})`
      }
      badgeContent={connectedPlayers.length > 0 ? connectedPlayers.length : null}
      badgeClass="bg-kod-info text-zinc-950"
      headerExtra={isOpen ? <ConnectionStatusIndicator showDetails={true} localization={localization} /> : null}
    >
      <div className="space-y-3">
        {visiblePlayers.length === 0 ? (
          <div className="text-center py-8 text-kod-muted">
            <div className="text-4xl opacity-40 mb-2" aria-hidden="true">
              👥
            </div>
            <p className="text-sm m-0">
              {localization['UI.Room.NoPlayersConnected'] || 'Nenhum jogador conectado'}
            </p>
          </div>
        ) : (
          orderedPlayers.map((player) => (
            <PlayerDetailedStatus
              key={player.id}
              player={player}
              briefStats={player.user_id ? playersStatsMap[player.user_id] : null}
              isCurrentPlayer={player.id === currentPlayer?.id}
              localization={localization}
              gameData={gameData}
              canKick={isCurrentPlayerMaster}
              onKickPlayer={onKickPlayer}
              canEliminate={isCurrentPlayerMaster && matchStatus === 'in_progress'}
              onEliminatePlayer={onEliminatePlayer}
              canRevive={isCurrentPlayerMaster && matchStatus === 'in_progress'}
              onRevivePlayer={onRevivePlayer}
              isMaster={Boolean(room && player.id === room.master_player_id)}
              matchStatus={matchStatus}
              players={players}
            />
          ))
        )}
      </div>
    </SidebarDrawerShell>
  );
};

export default memo(PlayersSidebar);
