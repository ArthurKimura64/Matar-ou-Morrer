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
    {
      key: 'Desert',
      label: localization['Terrain.Dessert'] || 'Deserto',
      value: technique.Desert
    },
    {
      key: 'City',
      label: localization['Terrain.City'] || 'Cidade',
      value: technique.City
    },
    {
      key: 'Landfill',
      label: localization['Terrain.Junkyard'] || 'Lixão',
      value: technique.Landfill
    },
    {
      key: 'Mountain',
      label: localization['Terrain.Mountain'] || 'Montanha',
      value: technique.Mountain
    }
  ];

  const canRoll = typeof onRollTerrain === 'function';

  return (
    <div className="card sm:col-10 my-3 p-0 overflow-hidden">
      <div className="row g-0 align-items-stretch">
        <div className="col-12 md:col-6 border-end d-flex flex-column">
          <div className="card-header">{localization['Characteristic.Title']}</div>
          <ul className="list-group list-group-flush flex-grow-1 d-flex flex-column mb-0">
            <li className="list-group-item flex-fill d-flex align-items-center">
              <span>
                <b>{localization['Characteristic.DodgePoints']}: </b>
                {actor.DodgePoints}
              </span>
            </li>
            <li className="list-group-item flex-fill d-flex align-items-center">
              <span>
                <b>{localization['Characteristic.OportunityAttack']}: </b>
                {actor.OportunityAttacks}
              </span>
            </li>
            <li className="list-group-item flex-fill d-flex align-items-center">
              <span>
                <b>{localization['Characteristic.ExplorationItens']}: </b>
                {actor.ExplorationItens}
              </span>
            </li>
            <li className="list-group-item flex-fill d-flex align-items-center">
              <span>
                <b>{localization['Characteristic.DefenseDices']}: </b>
                {typeof actor.NumberOfDefenseDices === 'string'
                  ? localization[actor.NumberOfDefenseDices] || actor.NumberOfDefenseDices
                  : actor.NumberOfDefenseDices}
              </span>
            </li>
          </ul>
        </div>

        <div className="col-12 md:col-6 d-flex flex-column">
          <div className="card-header">{localization['Characteristic.Tecnique']}</div>
          <ul className="list-group list-group-flush flex-grow-1 d-flex flex-column mb-0">
            {terrainItems.map(({ key, label, value }) => {
              const displayValue = value || notDefinedLabel;
              const parsedDice = value ? parseDiceExpression(value) : null;

              return (
                <li
                  key={key}
                  className="list-group-item flex-fill d-flex align-items-center justify-content-between gap-2"
                >
                  <span>
                    <b>{label}: </b>
                    {(!parsedDice || !canRoll) && displayValue}
                  </span>

                  {parsedDice && canRoll && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      style={{ fontSize: '0.78rem', lineHeight: 1.35 }}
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

      {(deathCount >= 2 || showReivolk) && (
        <div className="mb-4 border-top px-3 position-relative">
          {onToggleCardExposure && (
            <button
              type="button"
              className={`btn btn-sm position-absolute ${
                exposedCards.has(`Reivolk.${actor.ID}`) ? 'btn-success' : 'btn-outline-secondary'
              }`}
              style={{
                top: '10px',
                right: '10px',
                zIndex: 1,
                width: '28px',
                height: '28px',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px'
              }}
              onClick={() => onToggleCardExposure(`Reivolk.${actor.ID}`)}
              title={
                exposedCards.has(`Reivolk.${actor.ID}`)
                  ? 'Ocultar Reivolk da mesa'
                  : 'Expor Reivolk na mesa'
              }
            >
              👁️
            </button>
          )}
          <h5 className="text-secondary mb-2 text-center">
            {localization['Characteristic.Reivolk.Title']}
          </h5>
          <h5 className="mb-2 text-info text-center">
            {localization[`Character.Reivolk.${actor.ID}.Title`]}
          </h5>
          {localization[`Character.Reivolk.${actor.ID}.Description`] && (
            <div
              className="col-12 text-light text-center"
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