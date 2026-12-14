import React from 'react';

const PlayerStatusBadge = ({ player, localization = {} }) => {
  const getStatusInfo = () => {
    switch (player.status) {
      case 'selecting':
        return {
          text: localization['UI.PlayerStatus.WaitingSelection'] || 'Aguardando seleção',
          classes: 'bg-kod-sec text-kod-main',
          icon: '🔍'
        };
      case 'creating':
        return {
          text: player.character_name
            ? `${localization['UI.PlayerStatus.CreatingCharacter'] || 'Criando personagem'} (${player.character_name})`
            : localization['UI.PlayerStatus.CreatingCharacter'] || 'Criando personagem',
          classes: 'bg-kod-warning text-zinc-950',
          icon: '⚙️'
        };
      case 'playing':
      case 'ready':
        return {
          text: player.character_name || localization['UI.PlayerStatus.Ready'] || 'Pronto',
          classes: 'bg-kod-success text-white',
          icon: '✅'
        };
      default:
        return {
          text: localization['UI.PlayerStatus.Unknown'] || 'Desconhecido',
          classes: 'bg-kod-surface border border-kod-border text-kod-muted',
          icon: '❓'
        };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <span className={`kod-badge inline-flex items-center gap-1 ${statusInfo.classes}`}>
      <span aria-hidden="true">{statusInfo.icon}</span>
      <span>{statusInfo.text}</span>
    </span>
  );
};

export default PlayerStatusBadge;
