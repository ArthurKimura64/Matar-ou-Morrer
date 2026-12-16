import { useState, useMemo } from 'react';
import BaseModal from '../../components/BaseModal';
import CharacteristicCard from './CharacteristicCard';
import { sanitizeHtml } from '../../utils/sanitize';
import { getCategoryStyle } from '../../utils/categoryStyles';

const DIFFICULTY_COLORS = {
  1: '#22c55e',
  2: '#eab308',
  3: '#ef4444'
};

const SORT_OPTIONS = [
  { type: 'name', order: 'asc', labelKey: 'UI.Sort.NameAsc', fallback: 'Nome ↑' },
  { type: 'name', order: 'desc', labelKey: 'UI.Sort.NameDesc', fallback: 'Nome ↓' },
  { type: 'title', order: 'asc', labelKey: 'UI.Sort.TitleAsc', fallback: 'Título ↑' },
  { type: 'title', order: 'desc', labelKey: 'UI.Sort.TitleDesc', fallback: 'Título ↓' },
  { type: 'difficulty', order: 'asc', labelKey: 'UI.Sort.DifficultyAsc', fallback: 'Dificuldade ↑' },
  { type: 'difficulty', order: 'desc', labelKey: 'UI.Sort.DifficultyDesc', fallback: 'Dificuldade ↓' },
  { type: 'generation', order: 'asc', labelKey: 'UI.Sort.GenerationAsc', fallback: 'Geração ↑' },
  { type: 'generation', order: 'desc', labelKey: 'UI.Sort.GenerationDesc', fallback: 'Geração ↓' }
];

const KIT_FIELDS = [
  { field: 'NumberOfUnlimitedAttacks', labelKey: 'Characteristic.Attack.Short', fallback: 'Ataques', color: 'danger' },
  { field: 'NumberOfWeapons', labelKey: 'Characteristic.Weapon.Short', fallback: 'Armas', color: 'danger' },
  { field: 'NumberOfPassives', labelKey: 'Characteristic.Passive.Short', fallback: 'Passivas', color: 'success' },
  { field: 'NumberOfDevices', labelKey: 'Characteristic.Device.Short', fallback: 'Dispositivos', color: 'info' },
  { field: 'NumberOfPowers', labelKey: 'Characteristic.Power.Short', fallback: 'Poderes', color: 'primary' },
  { field: 'NumberOfSpecialAbilities', labelKey: 'Characteristic.SpecialAbility.Short', fallback: 'Especiais', color: 'warning' },
  {
    field: 'NumberOfPassiveSpecialAbilities',
    labelKey: 'Characteristic.PassiveSpecialAbility.Short',
    fallback: 'Pass. Esp.',
    color: 'warning'
  }
];

const CharacterSelection = ({
  gameData,
  localization = {},
  onCharacterSelect,
  players = [],
  currentPlayerId,
  currentPlayer
}) => {
  const effectivePlayerId = currentPlayerId || currentPlayer?.id;
  const actorDefinitions = useMemo(() => gameData?.ActorDefinitions || [], [gameData?.ActorDefinitions]);

  const [sortIndex, setSortIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState(null);
  const [selectedGeneration, setSelectedGeneration] = useState('all');
  const [previewActor, setPreviewActor] = useState(null);

  const currentSort = SORT_OPTIONS[sortIndex];
  const isSortedByGeneration = currentSort.type === 'generation';

  const generations = useMemo(() => {
    const gens = new Set(actorDefinitions.map((a) => a.Generation || 1));
    return [...gens].sort((a, b) => a - b);
  }, [actorDefinitions]);

  const getCharacterStatus = (actorId) => {
    const actorName = String(localization[`Character.Name.${actorId}`] ?? actorId ?? '').trim();

    const matchesActor = (player) => {
      const pActorId = player.actor_id ?? player.character?.actor?.ID ?? player.character?.ID;
      const pCharName = String(player.character_name ?? '').trim();
      return (
        (pActorId !== undefined && pActorId !== null && String(pActorId) === String(actorId)) ||
        (pCharName !== '' && pCharName === actorName)
      );
    };

    const otherPlayersReady = players.filter(
      (player) =>
        player.id !== effectivePlayerId &&
        player.is_connected !== false &&
        (player.status === 'ready' || player.status === 'playing') &&
        matchesActor(player)
    );

    if (otherPlayersReady.length > 0) {
      return { disabled: true, status: 'taken', playerName: otherPlayersReady[0].name };
    }

    const otherPlayersCreating = players.filter(
      (player) =>
        player.id !== effectivePlayerId &&
        player.is_connected !== false &&
        player.status === 'creating' &&
        matchesActor(player)
    );

    if (otherPlayersCreating.length > 0) {
      return { disabled: true, status: 'creating', playerName: otherPlayersCreating[0].name };
    }

    return { disabled: false, status: 'available' };
  };

  const sortedActors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = actorDefinitions.filter((a) => {
      if (selectedDifficulty !== null && (a.Difficulty || 2) !== selectedDifficulty) return false;
      if (selectedGeneration !== 'all' && String(a.Generation || 1) !== String(selectedGeneration)) return false;
      if (!q) return true;
      const name = String(localization[`Character.Name.${a.ID}`] || a.ID || '').toLowerCase();
      const title = String(localization[`Character.Title.${a.ID}`] || '').toLowerCase();
      const idStr = String(a.ID || '').toLowerCase();
      return name.includes(q) || title.includes(q) || idStr.includes(q);
    });

    const { type, order } = currentSort;
    const dir = order === 'asc' ? 1 : -1;

    const getName = (a) => String(localization[`Character.Name.${a.ID}`] || a.ID || '');
    const getTitle = (a) => String(localization[`Character.Title.${a.ID}`] || '');

    return [...filtered].sort((a, b) => {
      let comparison = 0;

      if (type === 'name') {
        comparison = getName(a).localeCompare(getName(b));
      } else if (type === 'title') {
        comparison = getTitle(a).localeCompare(getTitle(b));
      } else if (type === 'difficulty') {
        comparison = (a.Difficulty || 2) - (b.Difficulty || 2);
      } else if (type === 'generation') {
        comparison = (a.Generation || 1) - (b.Generation || 1);
      }

      if (comparison === 0 && type !== 'name') {
        return getName(a).localeCompare(getName(b));
      }

      return comparison * dir;
    });
  }, [actorDefinitions, localization, currentSort, searchQuery, selectedDifficulty, selectedGeneration]);

  const groupedByGeneration = useMemo(() => {
    if (!isSortedByGeneration) return null;
    const groups = {};
    sortedActors.forEach((actor) => {
      const gen = actor.Generation || 1;
      if (!groups[gen]) groups[gen] = [];
      groups[gen].push(actor);
    });
    return groups;
  }, [sortedActors, isSortedByGeneration]);

  const renderCharacterButton = (actor) => {
    const status = getCharacterStatus(actor.ID);
    const localizedName = localization[`Character.Name.${actor.ID}`];
    const localizedTitle = localization[`Character.Title.${actor.ID}`];
    const characterName = localizedName && localizedTitle ? `${localizedName} (${localizedTitle})` : actor.ID;

    const difficulty = actor.Difficulty || 2;
    const diffColor = DIFFICULTY_COLORS[difficulty] || DIFFICULTY_COLORS[2];
    const diffLabel = localization[`Difficulty.${difficulty}`] || '';
    const diffTooltip = `${localization['Difficulty.Label'] || 'Dificuldade'}: ${diffLabel}`;

    return (
      <fieldset key={actor.ID} className="inline-flex m-1.5 border-0 p-0 min-w-0" aria-label={characterName}>
        <button
          type="button"
          className={`kod-btn text-sm rounded-r-none border-r-0 ${
            status.disabled ? 'kod-btn-secondary' : 'kod-btn-outline'
          }`}
          onClick={() => !status.disabled && onCharacterSelect(actor)}
          disabled={status.disabled}
          style={{ borderLeft: `3px solid ${diffColor}` }}
          title={
            status.status === 'creating'
              ? `${status.playerName} ${localization['UI.CharacterSelection.TakenByPlayer'] || 'está montando este personagem'}`
              : status.status === 'taken'
              ? `${status.playerName} ${localization['UI.CharacterSelection.AlreadyCreated'] || 'já escolheu este personagem'}`
              : `${localization['UI.CharacterSelection.ClickToCreate'] || 'Clique para montar'} ${characterName}\n${diffTooltip}`
          }
        >
          {status.status === 'creating' && <span aria-hidden="true">⚒️</span>}
          {status.status === 'taken' && <span aria-hidden="true">🔒</span>}
          <span>{characterName}</span>
        </button>

        <button
          type="button"
          className="kod-btn kod-btn-secondary px-2.5 rounded-l-none"
          onClick={() => setPreviewActor(actor)}
          title={`Pré-visualizar ${characterName}`}
          aria-label={`Pré-visualizar ${characterName}`}
        >
          <span aria-hidden="true">👁️</span>
        </button>
      </fieldset>
    );
  };

  const sortedGenerations = currentSort.order === 'asc' ? generations : [...generations].reverse();

  const previewStatus = previewActor ? getCharacterStatus(previewActor.ID) : null;
  const previewName = previewActor ? localization[`Character.Name.${previewActor.ID}`] || previewActor.ID : '';
  const previewTitle = previewActor ? localization[`Character.Title.${previewActor.ID}`] || '' : '';
  const previewDesc = previewActor ? localization[`Character.Description.${previewActor.ID}`] || '' : '';
  const previewDiff = previewActor?.Difficulty || 2;
  const previewDiffLabel = localization[`Difficulty.${previewDiff}`] || '';
  const previewGenLabel = previewActor
    ? localization[`Generation.${previewActor.Generation || 1}`] || `Geração ${previewActor.Generation || 1}`
    : '';
  const previewKitItems = previewActor
    ? KIT_FIELDS.map((item) => ({
        ...item,
        count: Number(previewActor[item.field]) || 0,
        label: localization[item.labelKey] || item.fallback
      })).filter((item) => item.count > 0)
    : [];

  return (
    <section aria-label="Seleção de personagem">
      <header className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-1 max-w-75">
          <label htmlFor="character-search-input" className="sr-only">
            Buscar personagem
          </label>
          <input
            id="character-search-input"
            type="text"
            className="kod-input py-1.5 text-sm"
            placeholder="🔍 Buscar por nome ou título..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            maxLength={40}
          />
          {searchQuery && (
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary px-2.5"
              aria-label="Limpar busca"
              onClick={() => setSearchQuery('')}
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="character-gen-filter"
            className="kod-input py-1.5 text-xs w-auto"
            value={selectedGeneration}
            onChange={(e) => setSelectedGeneration(e.target.value)}
            aria-label={localization['Generation.Label'] || 'Filtrar por geração'}
          >
            <option value="all">{localization['Generation.All'] || 'Todas as gerações'}</option>
            {generations.map((gen) => (
              <option key={gen} value={gen}>
                {localization[`Generation.${gen}`] || `Geração ${gen}`}
              </option>
            ))}
          </select>

          <label htmlFor="character-sort-select" className="sr-only">
            {localization['UI.CharacterSelection.SortOptions'] || 'Ordenação'}
          </label>
          <select
            id="character-sort-select"
            className="kod-input py-1.5 text-xs w-auto"
            value={sortIndex}
            onChange={(e) => setSortIndex(Number(e.target.value))}
            title={localization['UI.CharacterSelection.SortOptions'] || 'Ordenação'}
          >
            {SORT_OPTIONS.map((opt, i) => (
              <option key={opt.labelKey} value={i}>
                {localization[opt.labelKey] || opt.fallback}
              </option>
            ))}
          </select>
        </div>
      </header>

      <fieldset
        className="flex flex-wrap items-center justify-center gap-2 mb-4 border-0 p-0 m-0"
        aria-label="Filtrar por dificuldade"
      >
        {[1, 2, 3].map((level) => {
          const isActive = selectedDifficulty === level;
          const label =
            localization[`Difficulty.${level}`] || (level === 1 ? 'Fácil' : level === 2 ? 'Médio' : 'Difícil');

          return (
            <button
              key={level}
              type="button"
              onClick={() => setSelectedDifficulty((prev) => (prev === level ? null : level))}
              className={`kod-btn py-1 px-2.5 text-xs inline-flex items-center gap-1.5 ${
                isActive ? 'bg-white text-zinc-950 font-bold' : 'kod-btn-secondary'
              }`}
              style={isActive ? { borderColor: DIFFICULTY_COLORS[level] } : undefined}
              aria-pressed={isActive}
            >
              <span
                aria-hidden="true"
                className="inline-block w-2 h-2 rounded-xs"
                style={{ backgroundColor: DIFFICULTY_COLORS[level] }}
              />
              <span>{label}</span>
            </button>
          );
        })}

        {(selectedDifficulty !== null || selectedGeneration !== 'all' || searchQuery) && (
          <button
            type="button"
            className="bg-transparent border-0 px-1.5 py-0.5 text-xs font-semibold text-kod-info hover:underline"
            onClick={() => {
              setSelectedDifficulty(null);
              setSelectedGeneration('all');
              setSearchQuery('');
            }}
          >
            Limpar filtros
          </button>
        )}
      </fieldset>

      <div id="characterSelection">
        {sortedActors.length === 0 ? (
          <div className="text-center text-kod-muted py-8 text-sm">
            {searchQuery
              ? `Nenhum personagem encontrado para "${searchQuery}".`
              : 'Nenhum personagem encontrado para os filtros aplicados.'}
          </div>
        ) : isSortedByGeneration && groupedByGeneration ? (
          sortedGenerations.map((gen) => {
            const actors = groupedByGeneration[gen];
            if (!actors || actors.length === 0) return null;
            const genLabel = localization[`Generation.${gen}`] || `Geração ${gen}`;

            return (
              <section key={gen} className="mb-4" aria-label={genLabel}>
                <div className="flex items-center gap-2 mb-2 opacity-70">
                  <hr className="flex-1 border-kod-border-strong m-0" />
                  <span className="text-[11px] font-semibold text-kod-muted whitespace-nowrap">{genLabel}</span>
                  <hr className="flex-1 border-kod-border-strong m-0" />
                </div>
                <div className="flex flex-wrap justify-center">{actors.map(renderCharacterButton)}</div>
              </section>
            );
          })
        ) : (
          <div className="flex flex-wrap justify-center">{sortedActors.map(renderCharacterButton)}</div>
        )}
      </div>

      {/* Modal de Pré-visualização */}
      <BaseModal
        show={Boolean(previewActor)}
        onClose={() => setPreviewActor(null)}
        title={previewTitle ? `${previewName} — ${previewTitle}` : previewName}
        subtitle={`${previewGenLabel} • ${localization['Difficulty.Label'] || 'Dificuldade'}: ${previewDiffLabel}`}
        borderVariant="info"
        size="lg"
        footer={
          <>
            <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary px-3" onClick={() => setPreviewActor(null)}>
              Fechar
            </button>
            {previewStatus?.disabled ? (
              <span className="kod-badge bg-kod-sec text-kod-main py-1.5 px-3">
                {previewStatus.status === 'creating' ? '⚒️' : '🔒'} Em uso por {previewStatus.playerName}
              </span>
            ) : (
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-success font-bold px-4"
                onClick={() => {
                  const chosen = previewActor;
                  setPreviewActor(null);
                  if (chosen) onCharacterSelect(chosen);
                }}
              >
                ⚔️ Montar Personagem
              </button>
            )}
          </>
        }
      >
        {previewActor && (
          <div className="space-y-3">
            {previewDesc && (
              <div
                className="text-sm text-kod-main text-center px-2 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewDesc) }}
              />
            )}

            {previewKitItems.length > 0 && (
              <section aria-label="Composição da ficha" className="flex flex-wrap justify-center gap-2">
                {previewKitItems.map((item) => {
                  const cat = getCategoryStyle(item.color);
                  return (
                    <span
                      key={item.field}
                      className={`kod-badge bg-kod-surface border text-kod-main ${cat.border}`}
                    >
                      {item.count} {item.label}
                    </span>
                  );
                })}
              </section>
            )}

            <CharacteristicCard
              actor={previewActor}
              localization={localization}
              deathCount={0}
              showReivolk={true}
            />
          </div>
        )}
      </BaseModal>
    </section>
  );
};

export default CharacterSelection;