import React from 'react';
import { sanitizeHtml } from '../../utils/sanitize';
import { parseDiceExpression } from '../../rules';

const CharacteristicCard = ({
  actor,
  localization = {},
  deathCount = 0,
  exposedCards = new Set(),
  onToggleCardExposure,
  showReivolk = false,
  onRollTerrain = null
}) => {
  const notDefinedLabel = localization['Characteristic.NotDefined'] || 'Não definido';
  const technique = actor?.Tecnique || {};

  const terrainItems = [
    { key: 'Desert', label: localization['Terrain.Dessert'] || 'Deserto', value: technique.Desert },
    { key: 'City', label: localization['Terrain.City'] || 'Cidade', value: technique.City },
    { key: 'Landfill', label: localization['Terrain.Junkyard'] || 'Lixão', value: technique.Landfill },
    { key: 'Mountain', label: localization['Terrain.Mountain'] || 'Montanha', value: technique.Mountain }
  ];

  const canRoll = typeof onRollTerrain === 'function';
  const isReivolkExposed = exposedCards.has(`Reivolk.${actor.ID}`);

  return (
    <div className="kod-card w-full max-w-4xl mx-auto my-3 overflow-hidden">
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-kod-border">
        {/* Coluna 1: Características */}
        <div className="flex flex-col">
          <div className="kod-card-header px-3.5 py-2 text-sm text-white">
            {localization['Characteristic.Title'] || 'Características'}
          </div>
          <ul className="divide-y divide-kod-border flex-1 flex flex-col m-0 p-0 list-none">
            <li className="flex-1 flex items-center px-3.5 py-2 text-sm bg-kod-card-inner">
              <span>
                <b className="text-kod-main">{localization['Characteristic.DodgePoints']}: </b>
                {actor.DodgePoints}
              </span>
            </li>
            <li className="flex-1 flex items-center px-3.5 py-2 text-sm bg-kod-card-inner">
              <span>
                <b className="text-kod-main">{localization['Characteristic.OportunityAttack']}: </b>
                {actor.OportunityAttacks}
              </span>
            </li>
            <li className="flex-1 flex items-center px-3.5 py-2 text-sm bg-kod-card-inner">
              <span>
                <b className="text-kod-main">{localization['Characteristic.ExplorationItens']}: </b>
                {actor.ExplorationItens}
              </span>
            </li>
            <li className="flex-1 flex items-center px-3.5 py-2 text-sm bg-kod-card-inner">
              <span>
                <b className="text-kod-main">{localization['Characteristic.DefenseDices']}: </b>
                {typeof actor.NumberOfDefenseDices === 'string'
                  ? localization[actor.NumberOfDefenseDices] || actor.NumberOfDefenseDices
                  : actor.NumberOfDefenseDices}
              </span>
            </li>
          </ul>
        </div>

        {/* Coluna 2: Técnicas por Terreno */}
        <div className="flex flex-col">
          <div className="kod-card-header px-3.5 py-2 text-sm text-white">
            {localization['Characteristic.Tecnique'] || 'Técnicas'}
          </div>
          <ul className="divide-y divide-kod-border flex-1 flex flex-col m-0 p-0 list-none">
            {terrainItems.map(({ key, label, value }) => {
              const displayValue = value || notDefinedLabel;
              const parsedDice = value ? parseDiceExpression(value) : null;

              return (
                <li
                  key={key}
                  className="flex-1 flex items-center justify-between gap-2 px-3.5 py-2 text-sm bg-kod-card-inner"
                >
                  <span>
                    <b className="text-kod-main">{label}: </b>
                    {(!parsedDice || !canRoll) && displayValue}
                  </span>

                  {parsedDice && canRoll && (
                    <button
                      type="button"
                      className="kod-btn kod-btn-secondary py-0.5 px-2 text-xs"
                      onClick={() =>
                        onRollTerrain({
                          terrainLabel: label,
                          sides: parsedDice.sides,
                          count: parsedDice.count
                        })
                      }
                      title={`Rolar ${parsedDice.notation} (${label})`}
                    >
                      🎲 {displayValue}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Modo Reivolk */}
      {(deathCount >= 2 || showReivolk) && (
        <div className="relative border-t border-kod-border px-4 py-3 text-center">
          {onToggleCardExposure && (
            <button
              type="button"
              className={`kod-btn absolute top-2.5 right-2.5 w-7 h-7 p-0 text-xs ${
                isReivolkExposed ? 'kod-btn-success' : 'kod-btn-secondary'
              }`}
              onClick={() => onToggleCardExposure(`Reivolk.${actor.ID}`)}
              title={
                isReivolkExposed
                  ? localization['UI.Reivolk.HideFromTable'] || 'Ocultar Reivolk da mesa'
                  : localization['UI.Reivolk.ExposeOnTable'] || 'Expor Reivolk na mesa'
              }
            >
              👁️
            </button>
          )}

          <div className="text-xs font-bold uppercase tracking-wider text-kod-muted mb-0.5">
            {localization['Characteristic.Reivolk.Title'] || 'Modo Reivolk'}
          </div>
          <h5 className="text-base font-bold text-kod-info mb-1.5">
            {localization[`Character.Reivolk.${actor.ID}.Title`]}
          </h5>
          {localization[`Character.Reivolk.${actor.ID}.Description`] && (
            <div
              className="text-sm text-kod-main leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(localization[`Character.Reivolk.${actor.ID}.Description`])
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default CharacteristicCard;