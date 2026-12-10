import React from 'react';

const PlayerStatusBadge = ({ player, localization = {} }) => {
  const getStatusInfo = () => {
    switch (player.status) {
      case 'selecting':
        return {
          text: localization['UI.PlayerStatus.WaitingSelection'] || 'Aguardando seleção',
          bgColor: 'bg-secondary',
          textColor: 'text-white',
          icon: '🔍'
        };
      case 'creating':
        return {
          text: player.character_name 
            ? `${localization['UI.PlayerStatus.CreatingCharacter'] || 'Criando personagem'} (${player.character_name})`
            : (localization['UI.PlayerStatus.CreatingCharacter'] || 'Criando personagem'),
          bgColor: 'bg-warning',
          textColor: 'text-dark',
          icon: '⚙️'
        };
      case 'playing':
      case 'ready':
        return {
          text: player.character_name || (localization['UI.PlayerStatus.Ready'] || 'Pronto'),
          bgColor: 'bg-success',
          textColor: 'text-white',
          icon: '✅'
        };
      default:
        return {
          text: localization['UI.PlayerStatus.Unknown'] || 'Desconhecido',
          bgColor: 'bg-dark',
          textColor: 'text-white',
          icon: '❓'
        };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <span className={`badge ${statusInfo.bgColor} ${statusInfo.textColor} d-inline-flex align-items-center gap-1`}>
      <span aria-hidden="true">{statusInfo.icon}</span>
      <span>{statusInfo.text}</span>
    </span>
  );
};

export default PlayerStatusBadge;
