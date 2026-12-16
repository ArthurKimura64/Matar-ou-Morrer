import { useEffect, useState } from 'react';

const RoomLobby = ({
  onCreateRoom,
  onJoinRoom,
  onBack,
  onGoSolo,
  localization = {},
  defaultPlayerName = '',
  initialRoomCode = '',
  isSubmitting = false
}) => {
  const [roomName, setRoomName] = useState('');
  const [masterName, setMasterName] = useState(defaultPlayerName);
  const [roomId, setRoomId] = useState(initialRoomCode);
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    if (defaultPlayerName) {
      setMasterName((prev) => prev || defaultPlayerName);
      setPlayerName((prev) => prev || defaultPlayerName);
    }
  }, [defaultPlayerName]);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomId(initialRoomCode);
    }
  }, [initialRoomCode]);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (roomName.trim() && masterName.trim()) {
      await onCreateRoom(roomName.trim(), masterName.trim());
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setJoinError('');
    if (roomId.trim().length === 6 && playerName.trim()) {
      await onJoinRoom(roomId.trim(), playerName.trim());
    } else {
      setJoinError(
        localization['UI.Lobby.InvalidRoomCode'] ||
          'Por favor, digite um código de sala válido (6 dígitos) e seu nome.'
      );
    }
  };

  const hasInvite = Boolean(initialRoomCode);

  const createCard = (
    <article key="create" className="kod-card overflow-hidden flex flex-col">
      <header className="bg-blue-600/90 px-4 py-3 border-b border-kod-border">
        <h2 className="text-base font-bold text-white m-0">
          ✨ {localization['UI.Lobby.CreateRoom'] || 'Criar Nova Sala'}
        </h2>
      </header>
      <div className="p-4 flex-1">
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div>
            <label htmlFor="lobby-room-name" className="block text-xs font-semibold text-kod-main mb-1">
              {localization['UI.Lobby.RoomName'] || 'Nome da Sala'}
            </label>
            <input
              id="lobby-room-name"
              type="text"
              className="kod-input"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder={localization['UI.Lobby.RoomNamePlaceholder'] || 'Ex: Liga da Justiça'}
              maxLength={50}
              required
            />
          </div>
          <div>
            <label htmlFor="lobby-master-name" className="block text-xs font-semibold text-kod-main mb-1">
              {localization['UI.Lobby.YourMasterName'] || 'Seu Nome (Anfitrião)'}
            </label>
            <input
              id="lobby-master-name"
              type="text"
              className="kod-input"
              value={masterName}
              onChange={(e) => setMasterName(e.target.value)}
              placeholder={localization['UI.Lobby.MasterNamePlaceholder'] || 'Ex: Batman'}
              maxLength={30}
              required
            />
          </div>
          <button type="submit" className="kod-btn kod-btn-primary w-full font-bold" disabled={isSubmitting}>
            {isSubmitting ? 'Criando sala...' : localization['UI.Lobby.CreateSala'] || 'Criar Sala'}
          </button>
        </form>
      </div>
    </article>
  );

  const joinCard = (
    <article
      key="join"
      className={`kod-card overflow-hidden flex flex-col ${hasInvite ? 'border-2 border-kod-success' : ''}`}
    >
      <header className="bg-emerald-600/90 px-4 py-3 border-b border-kod-border flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white m-0">
          🚪 {localization['UI.Lobby.JoinRoom'] || 'Entrar em Sala'}
        </h2>
        {hasInvite && <span className="kod-badge bg-white text-zinc-900">Convite</span>}
      </header>
      <div className="p-4 flex-1">
        {hasInvite && (
          <div className="rounded-kod-btn border border-kod-success/60 bg-kod-success/15 px-3 py-2 text-xs text-kod-main mb-4">
            🔗 Convite detectado para a sala <strong>{initialRoomCode}</strong>! Confirme seu nome e clique em
            entrar.
          </div>
        )}
        <form onSubmit={handleJoinRoom} noValidate className="space-y-4">
          {joinError && (
            <div
              className="rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 px-3 py-2 text-xs text-kod-main"
              role="alert"
            >
              ⚠️ {joinError}
            </div>
          )}
          <div>
            <label htmlFor="lobby-room-id" className="block text-xs font-semibold text-kod-main mb-1">
              {localization['UI.Lobby.RoomId'] || 'ID da Sala'}
            </label>
            <input
              id="lobby-room-id"
              type="text"
              className="kod-input font-bold tracking-widest"
              value={roomId}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                setRoomId(value);
                if (joinError) setJoinError('');
              }}
              placeholder={localization['UI.Lobby.RoomIdPlaceholder'] || '123456'}
              maxLength={6}
              inputMode="numeric"
              required
            />
            <span className="block text-[11px] text-kod-muted mt-1">
              {localization['UI.Lobby.RoomIdHelper'] || 'Digite o código de 6 dígitos da sala'}
            </span>
          </div>
          <div>
            <label htmlFor="lobby-player-name" className="block text-xs font-semibold text-kod-main mb-1">
              {localization['UI.Lobby.PlayerName'] || 'Seu Nome'}
            </label>
            <input
              id="lobby-player-name"
              type="text"
              className="kod-input"
              value={playerName}
              onChange={(e) => {
                setPlayerName(e.target.value);
                if (joinError) setJoinError('');
              }}
              placeholder={localization['UI.Lobby.YourNamePlaceholder'] || 'Ex: João'}
              maxLength={30}
              required
            />
          </div>
          <button type="submit" className="kod-btn kod-btn-success w-full font-bold" disabled={isSubmitting}>
            {isSubmitting ? 'Entrando...' : localization['UI.Lobby.Join'] || 'Entrar'}
          </button>
        </form>
      </div>
    </article>
  );

  return (
    <section className="max-w-4xl mx-auto py-4 pb-10">
      <header className="text-center mb-6">
        <img
          src="/KillOrDieLogo.webp"
          alt={localization['Begin.Title'] || 'Matar ou Morrer'}
          width={760}
          height={264}
          decoding="async"
          className="mx-auto block rounded-xl my-2 max-h-[clamp(90px,18vh,150px)] w-auto"
        />
        <button type="button" className="kod-btn kod-btn-sm kod-btn-outline mb-3" onClick={onBack}>
          {localization['UI.Menu.BackToMenu'] || '← Voltar ao Menu'}
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">
          {localization['UI.Lobby.SystemTitle'] || 'Sistema de Salas'}
        </h1>
        <p className="text-sm text-kod-muted m-0">
          {localization['UI.Lobby.PlayWithFriends'] || 'Jogue com seus amigos!'}
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {hasInvite ? [joinCard, createCard] : [createCard, joinCard]}
      </div>

      <div className="kod-card border-kod-warning/60 mt-4 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-bold text-kod-warning">
          👤 {localization['UI.Lobby.ContinueSolo'] || 'Ou continue no modo solo'}
        </span>
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-warning px-4"
          onClick={onGoSolo || onBack}
        >
          {localization['UI.Lobby.CreateSolo'] || 'Criar Personagem Solo'}
        </button>
      </div>
    </section>
  );
};

export default RoomLobby;