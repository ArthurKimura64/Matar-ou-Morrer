import React from "react"
import WeaponSelectorList from "./WeaponSelectorList"

/**
 * ============================================================================
 * TELA DE CONFIGURAÇÃO DE NOVO COMBATE (CombatSetupView.jsx)
 * ============================================================================
 * Permite ao jogador iniciar um novo combate em 3 passos:
 * 1. Escolher seu Ataque ou Arma
 * 2. Escolher um ou mais Alvos (Defensores)
 * 3. Configurar opções (Ataque único / Ataques de oportunidade)
 * ============================================================================
 */
const CombatSetupView = ({
  matchStatus,
  currentPlayerData,
  combatMode,
  onChangeCombatMode,
  availableAttacks,
  selectedAttack,
  onSelectAttack,
  customAttack,
  onChangeCustomAttack,
  availableTargets,
  selectedDefenders,
  onToggleDefender,
  allowCounterAttack,
  onChangeAllowCounterAttack,
  allowOpportunityAttacks,
  onChangeAllowOpportunityAttacks,
  loading,
  onStartCombat,
  localization = {}
}) => {
  // 1. Verifica se a partida já foi iniciada
  if (matchStatus !== "in_progress") {
    return (
      <div className="p-3">
        <section className="alert alert-info mb-0" aria-label="Aviso de partida">
          <p className="mb-0">{localization?.["UI.Combat.StartMatchRequired"] || "🏁 Inicie uma partida antes de iniciar combates!"}</p>
        </section>
      </div>
    )
  }

  // 1B. Verifica se o jogador está vivo dentro da partida atual
  if (currentPlayerData?.in_match !== true || currentPlayerData?.is_alive === false) {
    return (
      <div className="p-3">
        <section className="alert alert-secondary mb-0" aria-label="Status do jogador no combate">
          <p className="mb-0">
            {currentPlayerData?.in_match !== true ?
              "👁️ Você está assistindo a partida atual. Aguarde a próxima partida para iniciar combates."
            : "💀 Você foi eliminado nesta partida e não pode iniciar combates."}
          </p>
        </section>
      </div>
    )
  }

  // 2. Verifica se o jogador já montou seu personagem
  const hasCharacter = Boolean(
    currentPlayerData?.character?.selections ||
    currentPlayerData?.selections ||
    currentPlayerData?.status === "ready" ||
    currentPlayerData?.status === "playing"
  )

  if (!hasCharacter) {
    return (
      <div className="p-3">
        <section className="alert alert-warning mb-0" aria-label="Personagem obrigatório">
          <p className="mb-0">
            {localization?.["UI.Combat.CreateCharacterRequired"] || "⚠️ Você precisa criar um personagem antes de iniciar combates!"}
          </p>
        </section>
      </div>
    )
  }

  const actor = currentPlayerData?.character?.actor
  const hasModes = Boolean(actor?.mode1 && actor?.mode2)
  const mode1Name = localization?.[actor?.mode1] || actor?.mode1 || "Modo 1"
  const mode2Name = localization?.[actor?.mode2] || actor?.mode2 || "Modo 2"

  return (
    <div className="combat-view-layout">
      <div className="combat-view-scroll">
        {/* Alternância de Modo (apenas para personagens com 2 modos) */}
        {hasModes && (
          <section className="mode-switch-section mb-3" aria-label="Modo de combate">
            <div className="mode-switch-title">{localization?.["UI.Combat.CombatMode"] || "🔀 Modo de Combate"}</div>
            <div className="btn-group" role="group">
              <button
                type="button"
                className={`btn ${combatMode === "mode1" ? "btn-primary" : "btn-outline-primary"}`}
                onClick={() => onChangeCombatMode("mode1")}
              >
                {mode1Name}
              </button>
              <button
                type="button"
                className={`btn ${combatMode === "mode2" ? "btn-primary" : "btn-outline-primary"}`}
                onClick={() => onChangeCombatMode("mode2")}
              >
                {mode2Name}
              </button>
            </div>
            <div className="mode-info-text">
              {localization?.["UI.Combat.ModeDefinesHint"] || "✨ Define ataques/armas e estatísticas disponíveis"}
            </div>
          </section>
        )}

        {/* Passo 1: Selecionar Ataque/Arma */}
        <section className="mb-3" aria-label="Selecionar ataque ou arma">
          <h3 className="text-white mb-2 border-bottom border-secondary pb-2">
            {localization?.["UI.Combat.SelectAttackSection"] || "1️⃣ Selecione seu Ataque/Arma"}
          </h3>
          <WeaponSelectorList
            weapons={availableAttacks}
            selectedWeapon={selectedAttack}
            onSelectWeapon={onSelectAttack}
            customAttack={customAttack}
            onChangeCustomAttack={onChangeCustomAttack}
            actor={actor}
            combatMode={combatMode}
            localization={localization}
            accentColor="success"
          />
        </section>

        {/* Passo 2: Selecionar Alvo(s) */}
        <section className="mb-3" aria-label="Selecionar alvos">
          <h3 className="text-white mb-2 border-bottom border-secondary pb-2">
            {localization?.["UI.Combat.SelectTargetSection"] || "2️⃣ Selecione o(s) Alvo(s)"}
          </h3>

          {availableTargets.length === 0 ?
            <div className="alert alert-info mb-0">
              <small>{localization?.["UI.Combat.NoTargetsAvailable"] || "Nenhum jogador disponível para combate no momento."}</small>
            </div>
          : <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
              {availableTargets.map((player) => {
                const isSelected = selectedDefenders.includes(player.id)
                const charName =
                  player.character_name ||
                  player.character?.actor?.Name ||
                  player.character?.actor?.ID ||
                  localization?.["UI.Combat.CharacterFallback"] ||
                  "Personagem"

                return (
                  <li key={player.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      className={`card w-100 text-start border p-0 ${
                        isSelected ? "border-primary bg-primary bg-opacity-25" : "border-secondary bg-dark"
                      }`}
                      onClick={() => onToggleDefender(player.id)}
                    >
                      <span className="card-body p-2 d-flex flex-row justify-content-between align-items-center text-start gap-2 w-100">
                        <span className="text-start">
                          <span className="d-block text-white fw-semibold small">{player.name}</span>
                          <small className="text-muted" style={{ fontSize: "11px" }}>
                            {charName}
                          </small>
                        </span>
                        {isSelected && (
                          <span className="text-primary fw-bold flex-shrink-0" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          }
        </section>

        {/* Passo 3: Opções de Combate */}
        <section className="mb-2" aria-label="Opções de combate">
          <h3 className="text-white mb-2 border-bottom border-secondary pb-2">
            {localization?.["UI.Combat.OptionsSection"] || "3️⃣ Opções de Combate"}
          </h3>

          <div className="form-check form-switch mb-2">
            <input
              className="form-check-input"
              type="checkbox"
              id="singleAttack"
              checked={!allowCounterAttack}
              onChange={(e) => onChangeAllowCounterAttack(!e.target.checked)}
            />
            <label className="form-check-label text-white" htmlFor="singleAttack">
              <small>{localization?.["UI.Combat.SingleAttack"] || "Ataque único (não pode revidar)"}</small>
            </label>
          </div>

          {!allowCounterAttack && (
            <div className="alert alert-warning mt-1 py-1 px-2 mb-2">
              <small style={{ fontSize: "10px" }}>
                {localization?.["UI.Combat.SingleAttackHint"] || "⚡ Apenas 1 rodada de ataque sem possibilidade de contra-ataque"}
              </small>
            </div>
          )}

          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id="opportunityAttacks"
              checked={allowOpportunityAttacks}
              onChange={(e) => onChangeAllowOpportunityAttacks(e.target.checked)}
            />
            <label className="form-check-label text-white" htmlFor="opportunityAttacks">
              <small>{localization?.["UI.Combat.AllowOpportunity"] || "Permitir ataques de oportunidade"}</small>
            </label>
          </div>

          {allowOpportunityAttacks && (
            <div className="alert alert-info mt-1 py-1 px-2 mb-0">
              <small style={{ fontSize: "10px" }}>
                {localization?.["UI.Combat.AllowOpportunityHint"] || "👁️ Espectadores podem dar 1 ataque de oportunidade"}
              </small>
            </div>
          )}
        </section>
      </div>

      {/* Rodapé Fixo: Resumo + Botão Iniciar Combate */}
      <footer className="combat-view-footer">
        {selectedAttack && selectedDefenders.length > 0 && (
          <small className="text-light d-flex flex-wrap justify-content-between gap-1" style={{ fontSize: "11px" }}>
            <span>
              🎯 <strong>{selectedAttack.Name}</strong>
            </span>
            <span>
              👥 {selectedDefenders.length} •{" "}
              {allowCounterAttack ?
                localization?.["UI.Combat.FullCombat"] || "Combate Completo"
              : localization?.["UI.Combat.SingleAttackType"] || "Ataque Único"}
            </span>
          </small>
        )}

        <button
          type="button"
          className="btn btn-danger w-100 fw-bold"
          onClick={onStartCombat}
          disabled={loading || !selectedAttack || selectedDefenders.length === 0}
        >
          {loading ?
            <>
              <span className="spinner-border spinner-border-sm me-2" />
              {localization?.["UI.Combat.Starting"] || "Iniciando..."}
            </>
          : <>
              {localization?.["UI.Combat.StartCombat"] || "⚔️ Iniciar Combate"}
              {selectedDefenders.length > 0 && ` (${selectedDefenders.length})`}
            </>
          }
        </button>
      </footer>
    </div>
  )
}

export default CombatSetupView
