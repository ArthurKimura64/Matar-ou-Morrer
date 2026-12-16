import { useConnectionStatus } from '../hooks/useConnectionStatus';

const ConnectionStatusIndicator = ({ showDetails = false, localization = {} }) => {
  const { connectionStatus, forceCheck } = useConnectionStatus();

  if (!showDetails && connectionStatus.isConnected) {
    return null;
  }

  const getStatusIcon = () => {
    if (connectionStatus.isChecking) return '🔄';
    if (connectionStatus.isConnected) return '🟢';
    return '🔴';
  };

  const getStatusText = () => {
    if (connectionStatus.isChecking) {
      return localization['UI.Connection.Checking'] || 'Verificando...';
    }
    if (connectionStatus.isConnected) {
      const latencyText = connectionStatus.latency ? ` (${connectionStatus.latency}ms)` : '';
      return `${localization['UI.Connection.Connected'] || 'Conectado'}${latencyText}`;
    }
    return localization['UI.Connection.Disconnected'] || 'Desconectado';
  };

  const getStatusColor = () => {
    if (connectionStatus.isChecking) return 'text-kod-warning';
    if (connectionStatus.isConnected) return 'text-kod-success';
    return 'text-kod-danger';
  };

  const handleClick = () => {
    if (!connectionStatus.isChecking) {
      forceCheck().catch(() => {
        // Estado de erro já é atualizado internamente pelo hook useConnectionStatus
      });
    }
  };

  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 rounded-kod-btn bg-black/30 hover:bg-black/45 border border-white/10 transition-colors ${
        showDetails ? 'px-2.5 py-1.5 text-sm' : 'px-2 py-1 text-xs'
      }`}
      onClick={handleClick}
      disabled={connectionStatus.isChecking}
      title={
        connectionStatus.isConnected
          ? `${localization['UI.Connection.LastCheck'] || 'Última verificação:'} ${new Date(
              connectionStatus.lastCheck
            ).toLocaleTimeString()}`
          : connectionStatus.error ||
            localization['UI.Connection.ClickToCheck'] ||
            'Clique para verificar conexão'
      }
    >
      <span
        aria-hidden="true"
        className={connectionStatus.isChecking ? 'inline-block animate-spin' : undefined}
      >
        {getStatusIcon()}
      </span>
      <span className={`font-semibold ${getStatusColor()}`}>{getStatusText()}</span>
      {showDetails && (
        <small className="text-kod-muted ml-1 text-[11px]">
          {new Date(connectionStatus.lastCheck).toLocaleTimeString()}
        </small>
      )}
    </button>
  );
};

export default ConnectionStatusIndicator;
