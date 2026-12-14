import React from 'react';

const ACCENT_MAP = {
  success: {
    selectedBox: 'border-kod-success bg-kod-success/20',
    checkText: 'text-kod-success'
  },
  warning: {
    selectedBox: 'border-kod-warning bg-kod-warning/20',
    checkText: 'text-kod-warning'
  }
};

const WeaponSelectorList = ({
  weapons = [],
  selectedWeapon,
  onSelectWeapon,
  customAttack,
  onChangeCustomAttack,
  actor,
  combatMode = 'mode1',
  localization = {},
  accentColor = 'success'
}) => {
  const hasModes = Boolean(actor?.mode1 && actor?.mode2);
  const isCustomSelected = selectedWeapon?.ID === '__custom__';
  const accent = ACCENT_MAP[accentColor] || ACCENT_MAP.success;

  const handleUpdateCustom = (field, value) => {
    const updated = { ...customAttack, ID: '__custom__', [field]: value };
    onChangeCustomAttack(updated);
    if (isCustomSelected) {
      onSelectWeapon(updated);
    }
  };

  return (
    <section className="space-y-2" aria-label="Lista de armas e ataques">
      {weapons.length === 0 && (
        <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/10 px-3 py-2 text-xs text-kod-main">
          {localization?.['UI.Combat.NoAttacksAvailable'] || 'Você não possui ataques ou armas disponíveis.'}
        </div>
      )}

      {weapons.map((weapon, idx) => {
        const isSelected = Boolean(
          !isCustomSelected &&
            (weapon.ID ? selectedWeapon?.ID === weapon.ID : selectedWeapon?.Name === weapon.Name)
        );

        return (
          <article
            key={weapon.ID || idx}
            className={`kod-card p-2.5 cursor-pointer transition-colors ${
              isSelected ? `border-2 ${accent.selectedBox}` : 'hover:bg-kod-card-hover hover:border-kod-accent/60'
            }`}
            onClick={() => onSelectWeapon({ ...weapon })}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h6 className="text-xs font-bold text-white m-0 mb-1 flex flex-wrap items-center gap-1.5">
                  <span>{weapon.Name}</span>
                  {hasModes && weapon.modes && (
                    <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">
                      {localization?.[actor[combatMode]] || actor[combatMode] || combatMode}
                    </span>
                  )}
                </h6>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-kod-muted">
                  <span>🎲 {weapon.Dices ?? '0'}</span>
                  <span>⏱️ {weapon.LoadTime ?? '0'}</span>
                  <span>💥 {weapon.Damage || '0'}</span>
                  {weapon.Distance && <span>📏 {weapon.Distance}</span>}
                  {weapon.category && (
                    <span className="kod-badge bg-kod-sec text-kod-main text-[10px] py-0 px-1.5">
                      {weapon.category}
                    </span>
                  )}
                </div>
                {weapon.Description && (
                  <small className="block text-[10px] text-kod-info mt-1">{weapon.Description}</small>
                )}
                {weapon.Effects && (
                  <small className="block text-[10px] text-kod-warning mt-1">✨ {weapon.Effects}</small>
                )}
              </div>
              {isSelected && <span className={`font-bold shrink-0 ${accent.checkText}`}>✓</span>}
            </div>

            {isSelected && (
              <div className="mt-2 pt-2 border-t border-kod-border grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-kod-main mb-0.5">
                    {localization?.['UI.Combat.DiceLabel'] || '🎲 Dados:'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="kod-input py-1 px-2 text-xs"
                    value={selectedWeapon.Dices ?? ''}
                    maxLength={12}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onSelectWeapon({ ...selectedWeapon, Dices: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-kod-main mb-0.5">
                    {localization?.['UI.Combat.TimeLabel'] || '⏱️ Tempo:'}
                  </label>
                  <input
                    type="number"
                    className="kod-input py-1 px-2 text-xs"
                    value={selectedWeapon.LoadTime ?? ''}
                    min="-1"
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onSelectWeapon({ ...selectedWeapon, LoadTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-kod-main mb-0.5">
                    {localization?.['UI.Combat.DamageLabel'] || '💥 Dano:'}
                  </label>
                  <input
                    type="text"
                    className="kod-input py-1 px-2 text-xs"
                    value={selectedWeapon.Damage ?? ''}
                    maxLength={20}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onSelectWeapon({ ...selectedWeapon, Damage: e.target.value })}
                  />
                </div>
              </div>
            )}
          </article>
        );
      })}

      {/* Ataque Personalizado */}
      <article
        className={`kod-card p-2.5 cursor-pointer border-2 border-kod-warning/80 transition-colors ${
          isCustomSelected ? 'bg-kod-warning/20' : 'hover:bg-kod-card-hover'
        }`}
        onClick={() => onSelectWeapon({ ...customAttack, ID: '__custom__' })}
      >
        <div className="flex items-start justify-between gap-2 mb-1">
          <h6 className="text-xs font-bold text-kod-warning m-0">
            {localization?.['UI.Combat.CustomAttackCard'] || '⚙️ Ataque Personalizado'}
          </h6>
          {isCustomSelected && <span className="font-bold text-kod-warning">✓</span>}
        </div>

        {!isCustomSelected ? (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-kod-muted">
            <span>🎲 {customAttack.Dices ?? '0'}</span>
            <span>⏱️ {customAttack.LoadTime || '0'}</span>
            <span>💥 {customAttack.Damage || '0'}</span>
            <span className="kod-badge bg-kod-sec text-kod-main text-[10px] py-0 px-1.5">
              {customAttack.category}
            </span>
          </div>
        ) : (
          <div className="mt-2 pt-2 border-t border-kod-border space-y-2">
            <div>
              <label className="block text-[11px] text-kod-main mb-0.5">
                {localization?.['UI.Combat.WeaponName'] || 'Nome:'}
              </label>
              <input
                type="text"
                className="kod-input py-1 px-2 text-xs"
                value={customAttack.Name}
                placeholder={localization?.['UI.Combat.AttackNamePlaceholder'] || 'Nome do ataque'}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => handleUpdateCustom('Name', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-kod-main mb-0.5">
                  {localization?.['UI.Combat.DiceLabel'] || '🎲 Dados:'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="kod-input py-1 px-2 text-xs"
                  value={customAttack.Dices ?? ''}
                  maxLength={12}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleUpdateCustom('Dices', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-kod-main mb-0.5">
                  {localization?.['UI.Combat.TimeLabel'] || '⏱️ Tempo:'}
                </label>
                <input
                  type="number"
                  className="kod-input py-1 px-2 text-xs"
                  value={customAttack.LoadTime ?? ''}
                  min="-1"
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleUpdateCustom('LoadTime', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-kod-main mb-0.5">
                  {localization?.['UI.Combat.DamageLabel'] || '💥 Dano:'}
                </label>
                <input
                  type="text"
                  className="kod-input py-1 px-2 text-xs"
                  value={customAttack.Damage ?? ''}
                  maxLength={20}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleUpdateCustom('Damage', e.target.value)}
                />
              </div>
            </div>
          </div>
        )}
      </article>
    </section>
  );
};

export default WeaponSelectorList;
