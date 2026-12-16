import { memo, useMemo, useState } from 'react';
import { useRoomLive, useRoomStatic } from '../../context/RoomContext';
import { Utils } from '../../utils/cardFormatter';
import { getCategoryStyle } from '../../utils/categoryStyles';
import { buildDefinitionsIndex } from '../../utils/playerStateCodec';
import { sanitizeHtml } from '../../utils/sanitize';
import SidebarDrawerShell from './SidebarDrawerShell';

function resolveExposedCardData(itemId, cardIndexes, localization) {
  if (itemId.startsWith('Description.')) {
    const actorId = itemId.replace('Description.', '');
    const description = localization[`Character.Description.${actorId}`];
    if (!description) return null;

    const characterName = localization[`Character.Name.${actorId}`] || actorId;
    return {
      cardColor: 'secondary',
      title: `📖 ${localization['UI.TableCards.Description'] || 'Descrição'}: ${characterName}`,
      subtitle: null,
      description
    };
  }

  if (itemId.startsWith('Reivolk.')) {
    const actorId = itemId.replace('Reivolk.', '');
    const characterName = localization[`Character.Name.${actorId}`] || actorId;
    const reivolkTitle = localization[`Character.Reivolk.${actorId}.Title`];
    const reivolkDescription = localization[`Character.Reivolk.${actorId}.Description`];

    if (!reivolkTitle && !reivolkDescription) return null;

    return {
      cardColor: 'info',
      title: `⚡ ${localization['Characteristic.Reivolk.Title'] || 'Modo Reivolk'}: ${characterName}`,
      subtitle: reivolkTitle,
      description: reivolkDescription || ''
    };
  }

  const foundItem = cardIndexes.definitionsMap.get(itemId);
  if (!foundItem) return null;

  let cardColor = 'info';
  if (foundItem.ID.startsWith('Attack.') || foundItem.ID.startsWith('Weapon.')) {
    cardColor = 'danger';
  } else if (foundItem.ID.startsWith('Passive.')) {
    cardColor = 'success';
  } else if (foundItem.ID.startsWith('Power.')) {
    cardColor = 'primary';
  } else if (
    foundItem.ID.startsWith('SpecialAbility.') ||
    foundItem.ID.startsWith('PassiveSpecialAbility.')
  ) {
    cardColor = 'warning';
  }

  const needsTriggerPrefix =
    foundItem.ID.startsWith('Device.') ||
    foundItem.ID.startsWith('Power.') ||
    foundItem.ID.startsWith('SpecialAbility.');

  const title = needsTriggerPrefix
    ? Utils.createTriggerName(foundItem.ID, foundItem, localization)
    : localization[foundItem.ID] || foundItem.Name || foundItem.ID;

  const ownerActor = cardIndexes.ownerActorMap.get(foundItem.ID) || null;
  const isAttackOrWeapon = foundItem.ID.startsWith('Attack.') || foundItem.ID.startsWith('Weapon.');

  let description;
  if (isAttackOrWeapon) {
    description =
      foundItem.modes && Utils.modeSystem.hasModes(ownerActor)
        ? Utils.createDualModeDescription(foundItem, localization, ownerActor)
        : Utils.createAttackDescription(foundItem, localization);
  } else if (foundItem.modeRestriction && Utils.modeSystem.hasModes(ownerActor)) {
    description = Utils.createModeRestrictedDescription(foundItem, localization, ownerActor);
  } else {
    description =
      localization[foundItem.Description] ||
      foundItem.Description ||
      localization['UI.TableCards.NoDescription'] ||
      'Descrição não disponível';
  }

  return { cardColor, title, subtitle: null, description };
}

const TableCards = ({
  players: playersProp,
  currentPlayerId: currentPlayerIdProp,
  onHideCard = null,
  gameData: gameDataProp,
  localization: localizationProp,
  isOpen: isOpenProp,
  anySidebarOpen = false,
  onToggle,
  onSelectSidebar = null,
  drawerCounts = {}
}) => {
  const staticCtx = useRoomStatic();
  const liveCtx = useRoomLive();
  const players = playersProp ?? liveCtx?.players ?? [];
  const currentPlayerId = currentPlayerIdProp ?? staticCtx?.currentPlayerId ?? null;
  const gameData = gameDataProp ?? staticCtx?.gameData ?? {};
  const localization = localizationProp ?? staticCtx?.localization ?? {};

  const [isOpenLocal, setIsOpenLocal] = useState(false);
  const isOpen = isOpenProp !== undefined ? isOpenProp : isOpenLocal;

  const cardIndexes = useMemo(() => {
    if (gameData?.indexes?.definitionsMap && gameData?.indexes?.ownerActorMap) {
      return gameData.indexes;
    }

    const definitionsMap = buildDefinitionsIndex(gameData);
    const ownerActorMap = new Map();
    const actorFields = [
      'UnlimitedAttacksData',
      'WeaponsData',
      'PassivesData',
      'DevicesData',
      'PowersData',
      'SpecialAbilitiesData',
      'PassiveSpecialAbilitiesData'
    ];

    (gameData?.ActorDefinitions || []).forEach((act) => {
      actorFields.forEach((field) => {
        if (Array.isArray(act[field])) {
          act[field].forEach((id) => {
            if (!ownerActorMap.has(id)) ownerActorMap.set(id, act);
          });
        }
      });
    });

    return { definitionsMap, ownerActorMap };
  }, [gameData]);

  const toggleTableCards = () => {
    if (onToggle) onToggle();
    else setIsOpenLocal((prev) => !prev);
  };

  const playersWithExposedCards = players.filter(
    (player) =>
      player.is_connected !== false && Array.isArray(player.exposed_cards) && player.exposed_cards.length > 0
  );

  const exposedCountLabel = `${playersWithExposedCards.length} ${
    playersWithExposedCards.length === 1
      ? localization['UI.Common.PlayerSingular'] || 'jogador'
      : localization['UI.Common.PlayerPlural'] || 'jogadores'
  }`;

  return (
    <SidebarDrawerShell
      id="table"
      isOpen={isOpen}
      anySidebarOpen={anySidebarOpen}
      onToggle={toggleTableCards}
      onSelectSidebar={onSelectSidebar}
      drawerCounts={drawerCounts}
      title={`👁️ ${localization['UI.TableCards.Title'] || 'Cartas na Mesa'}`}
      subtitle={`${exposedCountLabel} ${localization['UI.TableCards.WithExposedCards'] || 'com cartas expostas'}`}
      accentVariant="success"
      toggleIcon="👁️"
      toggleLabel="Mesa"
      toggleTitle={
        isOpen
          ? localization['UI.TableCards.Close'] || 'Fechar cartas na mesa'
          : `${localization['UI.TableCards.Toggle'] || 'Cartas na Mesa'} (${exposedCountLabel})`
      }
      badgeContent={playersWithExposedCards.length > 0 ? playersWithExposedCards.length : null}
      badgeClass="bg-kod-warning text-zinc-950"
    >
      {playersWithExposedCards.length === 0 ? (
        <div className="text-center py-10 text-kod-muted space-y-2">
          <div className="text-5xl opacity-30" aria-hidden="true">
            👁️
          </div>
          <h3 className="text-sm font-bold text-white m-0">
            {localization['UI.TableCards.EmptyTable'] || 'Mesa Vazia'}
          </h3>
          <p className="text-xs m-0">
            {localization['UI.TableCards.NoCards'] || 'Nenhum jogador expôs cartas na mesa ainda.'}
          </p>
          <small className="block text-[11px] opacity-80">
            {localization['UI.TableCards.Hint'] ||
              'Dica: Use o ícone do olho 👁️ nas habilidades da sua ficha para expor cartas.'}
          </small>
        </div>
      ) : (
        <div className="space-y-4">
          {playersWithExposedCards.map((player) => (
            <section key={player.id} aria-label={`Cartas expostas por ${player.name}`}>
              <h3 className="text-sm font-bold text-kod-primary mb-2 flex items-center gap-2">
                <span>👤 {player.name}</span>
                <span className="kod-badge bg-kod-sec text-kod-main text-[11px]">
                  {player.exposed_cards.length}{' '}
                  {player.exposed_cards.length === 1
                    ? localization['UI.Common.CardSingular'] || 'carta'
                    : localization['UI.Common.CardPlural'] || 'cartas'}
                </span>
              </h3>

              <div className="space-y-2.5">
                {player.exposed_cards.map((itemId) => {
                  const cardInfo = resolveExposedCardData(itemId, cardIndexes, localization);
                  if (!cardInfo) return null;

                  const catStyle = getCategoryStyle(cardInfo.cardColor);
                  const canHide = Boolean(
                    currentPlayerId && player.id === currentPlayerId && typeof onHideCard === 'function'
                  );

                  return (
                    <article
                      key={itemId}
                      className={`kod-card relative border-2 overflow-hidden ${catStyle.border}`}
                      style={{ '--card-color-rgb': catStyle.rgb }}
                    >
                      {canHide && (
                        <button
                          type="button"
                          className="kod-btn kod-btn-secondary absolute top-1.5 right-1.5 w-6 h-6 p-0 text-[11px]"
                          onClick={() => onHideCard(itemId)}
                          title={localization['UI.CharacterSheet.HideFromTable'] || 'Ocultar da mesa'}
                          aria-label="Ocultar carta da mesa"
                        >
                          ✕
                        </button>
                      )}
                      <div className="kod-sheet-card-body">
                        <div className={`font-bold text-sm mb-1 ${catStyle.text} ${canHide ? 'pr-7' : ''}`}>
                          {cardInfo.title}
                        </div>
                        {cardInfo.subtitle && (
                          <div className="font-bold text-xs text-kod-info mb-1">{cardInfo.subtitle}</div>
                        )}
                        <div
                          className="text-xs sm:text-sm text-kod-main leading-relaxed wrap-break-word"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeHtml(cardInfo.description)
                          }}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </SidebarDrawerShell>
  );
};

export default memo(TableCards);
