import React, { memo, useMemo, useState } from 'react';
import { getCharacterAdditionalCounters } from '../../utils/AdditionalCountersConfig';
import PlayerStatusBadge from './PlayerStatusBadge';

const PlayerDetailedStatus = ({
  player,
  briefStats = null,
  isCurrentPlayer = false,
  localization = {},
  gameData,
  canKick = false,
  onKickPlayer = null,
  canEliminate = false,
  onEliminatePlayer = null,
  canRevive = false,
  onRevivePlayer = null,
  isMaster = false,
  matchStatus = null,
  players = []
}) => {
  const [showBriefStats, setShowBriefStats] = useState(false);

  const actorId = player?.actor_id || player?.character?.actor?.ID || player?.character?.ID;
  const actorData = useMemo(() => {
    if (actorId && gameData?.ActorDefinitions) {
      return gameData.ActorDefinitions.find((actor) => actor.ID === actorId);
    }
    return null;
  }, [actorId, gameData]);

  const counters = useMemo(() => {
    const vida = player?.counters?.vida ?? 20;
    const vida_max = Number(player?.counters?.vida_max) || 20;
    const esquiva = player?.counters?.esquiva ?? 0;
    const esquiva_max = Number(player?.counters?.esquiva_max) || Number(actorData?.DodgePoints) || 0;
    const oport = player?.counters?.oport ?? 0;
    const oport_max = Number(player?.counters?.oport_max) || Number(actorData?.OportunityAttacks) || 0;
    const item = player?.counters?.item ?? 0;
    const item_max = Number(player?.counters?.item_max) || Number(actorData?.ExplorationItens) || 0;

    return { vida, vida_max, esquiva, esquiva_max, oport, oport_max, item, item_max };
  }, [player?.counters, actorData]);

  const killCount = useMemo(() => {
    if (!player?.id) return 0;
    const storedKills = Number(player?.eliminations_count) || 0;
    const linkedKills = players.filter((p) => p.killed_by_player_id === player.id).length;
    return Math.max(storedKills, linkedKills);
  }, [players, player?.id, player?.eliminations_count]);

  const numericAdditionalCounters = useMemo(() => {
    let source = {};
    if (player?.additional_counters && Object.keys(player.additional_counters).length > 0) {
      source = player.additional_counters;
    } else if (actorData && gameData) {
      try {
        const characterName = player?.character_name || actorId;
        const derived = getCharacterAdditionalCounters(characterName, {
          actor: actorData,
          gameData,
          localization
        });
        Object.entries(derived || {}).forEach(([k, v]) => {
          source[k] = { ...v, current: 0 };
        });
      } catch {
        source = {};
      }
    }

    return Object.entries(source).filter(
      ([key, counter]) =>
        key !== '_notes' && typeof counter === 'object' && counter !== null && counter.current !== undefined
    );
  }, [player?.additional_counters, actorId, actorData, player?.character_name, gameData, localization]);

  const characteristicsData = useMemo(() => {
    const empty = {
      attacks: { total: 0, available: 0 },
      weapons: { total: 0, available: 0 },
      passives: { total: 0, available: 0 },
      devices: { total: 0, available: 0 },
      powers: { total: 0, available: 0 },
      specials: { total: 0, available: 0 },
      passiveSpecials: { total: 0, available: 0 }
    };
    if (!player) return empty;

    const hasPublicSummary =
      player.characteristics &&
      Object.values(player.characteristics).some(
        (v) => v && typeof v === 'object' && 'total' in v && 'available' in v
      );

    if (hasPublicSummary) {
      return {
        attacks: player.characteristics.attacks || empty.attacks,
        weapons: player.characteristics.weapons || empty.weapons,
        passives: player.characteristics.passives || empty.passives,
        devices: player.characteristics.devices || empty.devices,
        powers: player.characteristics.powers || empty.powers,
        specials: player.characteristics.specials || empty.specials,
        passiveSpecials: player.characteristics.passiveSpecials || empty.passiveSpecials
      };
    }

    if (!actorData) return empty;

    return {
      attacks: {
        total: Number(actorData.NumberOfUnlimitedAttacks) || 0,
        available: Number(actorData.NumberOfUnlimitedAttacks) || 0
      },
      weapons: {
        total: Number(actorData.NumberOfWeapons) || 0,
        available: Number(actorData.NumberOfWeapons) || 0
      },
      passives: {
        total: Number(actorData.NumberOfPassives) || 0,
        available: Number(actorData.NumberOfPassives) || 0
      },
      devices: {
        total: Number(actorData.NumberOfDevices) || 0,
        available: Number(actorData.NumberOfDevices) || 0
      },
      powers: {
        total: Number(actorData.NumberOfPowers) || 0,
        available: Number(actorData.NumberOfPowers) || 0
      },
      specials: { total: Number(actorData.NumberOfSpecialAbilities) || 0, available: 0 },
      passiveSpecials: { total: Number(actorData.NumberOfPassiveSpecialAbilities) || 0, available: 0 }
    };
  }, [player, actorData]);

  const getCharacteristicLabel = useMemo(() => {
    const labels = {
      attacks: localization['Characteristic.Attack.Title'] || 'Ataques sem Limites',
      weapons: localization['Characteristic.Weapon.Title'] || 'Armas Primárias',
      passives: localization['Characteristic.Passive.Title'] || 'Habilidades Passivas',
      devices: localization['Characteristic.Device.Title'] || 'Dispositivos',
      powers: localization['Characteristic.Power.Title'] || 'Poderes',
      specials: localization['Characteristic.SpecialAbility.Title'] || 'Habilidades Especiais',
      passiveSpecials:
        localization['Characteristic.PassiveSpecialAbility.Title'] || 'Habilidades Especiais Passivas'
    };
    return (key) => labels[key] || key;
  }, [localization]);

  const formatCounter = useMemo(
    () => (current, max) => (max && max > 0 ? `${current}/${max}` : String(current)),
    []
  );

  const counterItems = useMemo(() => {
    const esquivaRemaining = Math.max(0, counters.esquiva_max - counters.esquiva);
    const oportRemaining = Math.max(0, counters.oport_max - counters.oport);
    const itemRemaining = Math.max(0, counters.item_max - counters.item);

    return [
      {
        key: 'vida',
        label: localization['Characteristic.Health'] || 'Vida',
        value: formatCounter(counters.vida, counters.vida_max),
        dotColor: '#ef4444'
      },
      {
        key: 'esquiva',
        label: localization['Characteristic.DodgePoints'] || 'Pulo/Empurro',
        value: formatCounter(esquivaRemaining, counters.esquiva_max),
        dotColor: '#22c55e',
        title: `Restante (${counters.esquiva} gasto(s))`
      },
      {
        key: 'oport',
        label: localization['Characteristic.OportunityAttack'] || 'Oport.',
        value: formatCounter(oportRemaining, counters.oport_max),
        dotColor: '#f59e0b',
        title: `Restante (${counters.oport} gasto(s))`
      },
      {
        key: 'itens',
        label: localization['Characteristic.ExplorationItens'] || 'Itens',
        value: formatCounter(itemRemaining, counters.item_max),
        dotColor: '#9ca3af',
        title: `Restante (${counters.item} gasto(s))`
      },
      {
        key: 'mortes',
        label: localization['Characteristic.Kills'] || 'Abates',
        value: killCount,
        dotColor: '#b91c1c'
      },
      {
        key: 'defesa',
        label: localization['Characteristic.DefenseDices'] || 'Dados de defesa',
        value: actorData?.defenseRuleText
          ? 'Especial'
          : (actorData?.defenseDices ?? actorData?.NumberOfDefenseDices ?? 2),
        dotColor: '#8b5cf6',
        title: actorData?.defenseRuleText || undefined
      }
    ];
  }, [
    counters,
    actorData?.defenseRuleText,
    actorData?.defenseDices,
    actorData?.NumberOfDefenseDices,
    localization,
    formatCounter,
    killCount
  ]);

  if (!player?.name) {
    return (
      <article className="kod-card p-3 text-center text-xs text-kod-muted">
        {localization['UI.PlayerStatus.DataUnavailable'] || 'Dados não disponíveis'}
      </article>
    );
  }

  const isPlayerReady = player.status === 'ready' || player.status === 'playing';
  const isEliminatedInMatch =
    matchStatus === 'in_progress' && player.in_match === true && player.is_alive === false;

  return (
    <article
      className="kod-card bg-kod-card-inner p-3 hover:border-kod-accent/60 transition-colors"
      aria-label={`Status de ${player.name}`}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {matchStatus === 'in_progress' && (
            <span
              className="shrink-0 text-sm"
              title={
                player.in_match !== true
                  ? 'Espectador (fora da partida atual)'
                  : player.is_alive !== false
                  ? localization['UI.PlayerStatus.Alive'] || 'Vivo'
                  : localization['UI.PlayerStatus.Eliminated'] || 'Eliminado'
              }
            >
              {player.in_match !== true ? '👁️' : player.is_alive !== false ? '🟢' : '💀'}
            </span>
          )}
          <h3
            className={`text-sm font-bold text-white m-0 truncate ${
              isEliminatedInMatch ? 'opacity-50 line-through' : ''
            }`}
          >
            {player.name}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {player.is_connected === false && player.in_match === true && (
            <span className="kod-badge bg-kod-danger text-white text-[10px]">🔴 Offline</span>
          )}
          {isMaster && (
            <span className="kod-badge bg-kod-warning text-zinc-950 text-[10px]">
              👑 {localization['UI.Room.Master'] || 'Anfitrião'}
            </span>
          )}
          {isCurrentPlayer && (
            <span className="kod-badge bg-kod-primary text-white text-[10px]">
              {localization['UI.You'] || 'Você'}
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowBriefStats((prev) => !prev)}
            className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11px] transition-colors ${
              showBriefStats
                ? 'bg-kod-info text-zinc-950 border-kod-info'
                : 'bg-kod-surface text-kod-muted border-kod-border hover:text-white'
            }`}
            title={showBriefStats ? 'Ocultar perfil do jogador' : 'Ver resumo do perfil do jogador'}
            aria-expanded={showBriefStats}
          >
            👤
          </button>

          {canEliminate &&
            !isCurrentPlayer &&
            player.in_match === true &&
            player.is_alive !== false &&
            onEliminatePlayer && (
              <button
                type="button"
                onClick={() => onEliminatePlayer(player)}
                className="w-6 h-6 rounded-full border border-kod-warning text-kod-warning hover:bg-kod-warning hover:text-zinc-950 flex items-center justify-center text-[11px] transition-colors"
                title="Marcar jogador como eliminado (Anfitrião)"
              >
                ☠️
              </button>
            )}

          {canRevive &&
            player.in_match === true &&
            player.is_alive === false &&
            onRevivePlayer && (
              <button
                type="button"
                onClick={() => onRevivePlayer(player)}
                className="w-6 h-6 rounded-full border border-kod-success text-kod-success hover:bg-kod-success hover:text-white flex items-center justify-center text-[11px] transition-colors"
                title="Ressuscitar jogador na partida (Anfitrião)"
              >
                ✨
              </button>
            )}

          {canKick && !isCurrentPlayer && !isMaster && onKickPlayer && (
            <button
              type="button"
              onClick={() => onKickPlayer(player)}
              className="w-6 h-6 rounded-full border border-kod-danger text-kod-danger hover:bg-kod-danger hover:text-white flex items-center justify-center text-[10px] font-bold transition-colors"
              title={localization['UI.Room.KickPlayer'] || 'Expulsar jogador'}
            >
              ✕
            </button>
          )}
        </div>
      </header>

      {/* Badge de Status */}
      <div className="mb-2.5">
        <PlayerStatusBadge player={player} localization={localization} />
      </div>

      {/* Resumo Breve da Conta */}
      {showBriefStats && (
        <section
          className="mb-2.5 rounded-lg bg-white/5 border border-kod-border/50 p-2.5 animate-[fadeIn_0.15s_ease-out]"
          aria-label="Resumo do perfil"
        >
          <div className="flex items-center justify-between text-xs font-bold text-white mb-1.5">
            <span>👤 {briefStats ? briefStats.display_name : 'Perfil da Conta'}</span>
            {briefStats && <span className="text-kod-info">⭐ {briefStats.composite_score || 0} pts</span>}
          </div>

          {briefStats ? (
            <div className="divide-y divide-white/10 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-kod-muted">Partidas / Vitórias</span>
                <span className="font-bold text-white">
                  {briefStats.total_matches || 0} /{' '}
                  <span className="text-kod-success">{briefStats.total_wins || 0}</span>
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-kod-muted">Win Rate</span>
                <span className="font-bold text-kod-warning">{briefStats.win_rate || 0}%</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-kod-muted">Eliminações Totais</span>
                <span className="font-bold text-kod-danger">{briefStats.total_eliminations || 0}</span>
              </div>
              {briefStats.favorite_character && (
                <div className="flex justify-between py-1 gap-2">
                  <span className="text-kod-muted shrink-0">Personagem Favorito</span>
                  <span className="font-bold text-kod-info truncate">{briefStats.favorite_character}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center text-kod-muted text-xs py-1">
              Jogador convidado ou sem histórico registrado.
            </div>
          )}
        </section>
      )}

      {/* Contadores e Características (quando pronto) */}
      {isPlayerReady ? (
        <div className="space-y-2">
          {/* Contadores Principais */}
          <section className="rounded-lg bg-white/5 p-2.5" aria-label="Contadores do jogador">
            <div className="flex items-center justify-between mb-1.5">
              <h4 className="text-xs font-bold text-kod-main m-0 flex items-center gap-1.5">
                <span className="text-kod-info">⚡</span>
                {localization['UI.Counters.Special'] || 'Contadores'}
              </h4>
              <small className="text-[10px] text-kod-muted">valores restantes</small>
            </div>

            <div className="divide-y divide-white/10 text-xs">
              {counterItems.map(({ key, label, value, dotColor, title }) => (
                <div key={key} className="flex items-center justify-between py-1 gap-2" title={title}>
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-1.5 h-1.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="text-kod-muted truncate">{label}</span>
                  </span>
                  <span className="font-bold text-white tabular-nums shrink-0">{value}</span>
                </div>
              ))}
              {actorData?.defenseRuleText && (
                <small className="block text-[11px] text-kod-info pt-1.5 leading-snug">
                  🛡️ {actorData.defenseRuleText}
                </small>
              )}
            </div>
          </section>

          {/* Contadores Especiais */}
          {numericAdditionalCounters.length > 0 && (
            <section className="rounded-lg bg-white/5 p-2.5" aria-label="Contadores especiais">
              <h4 className="text-xs font-bold text-kod-main mb-1.5 flex items-center gap-1.5">
                <span className="text-kod-info">📊</span>
                {localization['UI.AdditionalCounters.Title'] || 'Contadores Especiais'}
              </h4>

              <div className="divide-y divide-white/10 text-xs">
                {numericAdditionalCounters.map(([key, counter]) => {
                  const displayText = counter.max ? `${counter.current}/${counter.max}` : String(counter.current);
                  let valueClass = 'text-kod-info';
                  let dotColor = '#06b6d4';
                  if (counter.max) {
                    if (counter.current === 0) {
                      valueClass = 'text-kod-danger';
                      dotColor = '#ef4444';
                    } else if (counter.current < counter.max / 2) {
                      valueClass = 'text-kod-warning';
                      dotColor = '#f59e0b';
                    } else {
                      valueClass = 'text-kod-success';
                      dotColor = '#22c55e';
                    }
                  }
                  const label = counter.label || key.replace('SpecialCustom.', '').replace(/\d+$/, '');
                  return (
                    <div key={key} className="flex items-center justify-between py-1 gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        {counter.icon && <span className="shrink-0">{counter.icon}</span>}
                        <span
                          className="w-1.5 h-1.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className="text-kod-muted truncate" title={label}>
                          {label}
                        </span>
                      </span>
                      <span className={`font-bold tabular-nums shrink-0 ${valueClass}`}>{displayText}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Características */}
          <section className="rounded-lg bg-white/5 p-2.5" aria-label="Características do personagem">
            <h4 className="text-xs font-bold text-kod-main mb-1.5 flex items-center gap-1.5">
              <span className="text-kod-warning">🎯</span>
              {localization['Characteristic.Title'] || 'Características'}
            </h4>

            <div className="divide-y divide-white/10 text-xs">
              {Object.entries(characteristicsData)
                .filter(([, data]) => data.total > 0)
                .map(([key, data]) => {
                  const characteristicLabel = getCharacteristicLabel(key);
                  const isConsumable = !['attacks', 'weapons', 'passives', 'passiveSpecials'].includes(key);
                  const isPassiveSpecial = key === 'passiveSpecials';
                  const displayText =
                    isConsumable || isPassiveSpecial ? `${data.available}/${data.total}` : `${data.available}`;

                  let textColor = 'text-kod-success';
                  if (isPassiveSpecial) {
                    if (data.available === 0) textColor = 'text-kod-muted';
                    else if (data.available < data.total) textColor = 'text-kod-warning';
                  } else if (data.available === 0) {
                    textColor = isConsumable ? 'text-kod-danger' : 'text-kod-muted';
                  } else if (isConsumable && data.available < data.total) {
                    textColor = 'text-kod-warning';
                  }

                  return (
                    <div key={key} className="flex items-center justify-between py-1 gap-2">
                      <span className="text-kod-muted truncate" title={characteristicLabel}>
                        {characteristicLabel}
                      </span>
                      <span className={`font-bold tabular-nums shrink-0 ${textColor}`}>{displayText}</span>
                    </div>
                  );
                })}

              {Object.values(characteristicsData).every((data) => data.total === 0) && (
                <div className="text-kod-muted text-center py-2">
                  {localization['UI.PlayerStatus.NoCharacteristics'] || 'Nenhuma característica disponível'}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="rounded-lg bg-kod-primary/10 border border-kod-primary/30 p-3 text-center text-xs text-kod-muted">
          {player.status === 'creating' ? (
            <>
              <div>⚒️ {localization['UI.PlayerStatus.CreatingCharacter'] || 'Montando personagem'}</div>
              {player.character_name && (
                <strong className="block text-kod-info mt-1">{player.character_name}</strong>
              )}
            </>
          ) : (
            localization['UI.PlayerStatus.WaitingSelection'] || 'Aguardando seleção'
          )}
        </div>
      )}
    </article>
  );
};

export default memo(PlayerDetailedStatus);
