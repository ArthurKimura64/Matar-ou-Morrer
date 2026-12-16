import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Utils } from '../../utils/cardFormatter';
import { sanitizeHtml } from '../../utils/sanitize';
import { getCategoryStyle } from '../../utils/categoryStyles';
import CharacteristicCard from './CharacteristicCard';
import SelectionSection from './SelectionSection';

const EMPTY_ARRAY = [];

const SHORT_LABEL_KEYS = {
  attacks: { key: 'Characteristic.Attack.Short', fallback: 'Ataques', titleKey: 'Characteristic.Attack.Title' },
  weapons: { key: 'Characteristic.Weapon.Short', fallback: 'Armas', titleKey: 'Characteristic.Weapon.Title' },
  passives: { key: 'Characteristic.Passive.Short', fallback: 'Passivas', titleKey: 'Characteristic.Passive.Title' },
  devices: { key: 'Characteristic.Device.Short', fallback: 'Dispositivos', titleKey: 'Characteristic.Device.Title' },
  powers: { key: 'Characteristic.Power.Short', fallback: 'Poderes', titleKey: 'Characteristic.Power.Title' },
  specials: {
    key: 'Characteristic.SpecialAbility.Short',
    fallback: 'Especiais',
    titleKey: 'Characteristic.SpecialAbility.Title'
  },
  passiveSpecials: {
    key: 'Characteristic.PassiveSpecialAbility.Short',
    fallback: 'Pass. Esp.',
    titleKey: 'Characteristic.PassiveSpecialAbility.Title'
  }
};

function normalizeBuilderSelections(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const normalized = {};
  Object.keys(SHORT_LABEL_KEYS).forEach((key) => {
    if (Array.isArray(raw[key])) {
      normalized[key] = raw[key];
    }
  });
  return normalized;
}

const CharacterBuilder = ({
  actor,
  gameData,
  localization,
  onCharacterCreate,
  onBack,
  canConfirmCharacter = true,
  initialSelections = null,
  onDraftChange = null
}) => {
  const [selections, setSelections] = useState(() => normalizeBuilderSelections(initialSelections));
  const [isComplete, setIsComplete] = useState(false);
  const [savedBuildExists, setSavedBuildExists] = useState(false);
  const [buildFeedback, setBuildFeedback] = useState(null);

  const storageBuildKey = `kod_fav_build_${actor?.ID}`;
  const prevActorIdRef = useRef(actor?.ID);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (prevActorIdRef.current !== actor?.ID) {
      prevActorIdRef.current = actor?.ID;
      setSelections({});
    }
    if (actor?.ID) {
      setSavedBuildExists(Boolean(localStorage.getItem(storageBuildKey)));
    }
  }, [actor?.ID, storageBuildKey]);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (typeof onDraftChange === 'function') {
      onDraftChange(selections);
    }
  }, [selections, onDraftChange]);

  const selectionConfigs = useMemo(() => {
    const numOrLen = (numField, arr) => {
      const parsed = Number(numField);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
      return (arr || []).length || 0;
    };

    const configs = {
      attacks: {
        data: actor.UnlimitedAttacksData,
        number: numOrLen(actor.NumberOfUnlimitedAttacks, actor.UnlimitedAttacksData),
        definitions: gameData.AttackDefinitions,
        color: 'danger'
      },
      weapons: {
        data: actor.WeaponsData,
        number: numOrLen(actor.NumberOfWeapons, actor.WeaponsData),
        definitions: gameData.AttackDefinitions,
        color: 'danger'
      },
      passives: {
        data: actor.PassivesData,
        number: numOrLen(actor.NumberOfPassives, actor.PassivesData),
        definitions: gameData.PassiveDefinitions,
        color: 'success'
      },
      devices: {
        data: actor.DevicesData,
        number: numOrLen(actor.NumberOfDevices, actor.DevicesData),
        definitions: gameData.ConsumableDefinitions,
        color: 'info'
      },
      powers: {
        data: actor.PowersData,
        number: numOrLen(actor.NumberOfPowers, actor.PowersData),
        definitions: gameData.ConsumableDefinitions,
        color: 'primary'
      },
      specials: {
        data: actor.SpecialAbilitiesData,
        number: numOrLen(actor.NumberOfSpecialAbilities, actor.SpecialAbilitiesData),
        definitions: gameData.ConsumableDefinitions,
        color: 'warning'
      },
      passiveSpecials: {
        data: actor.PassiveSpecialAbilitiesData,
        number: numOrLen(actor.NumberOfPassiveSpecialAbilities, actor.PassiveSpecialAbilitiesData),
        definitions: gameData.PassiveDefinitions,
        color: 'warning'
      }
    };

    Object.entries(configs).forEach(([type, config]) => {
      const meta = SHORT_LABEL_KEYS[type];
      config.shortTitle = localization[meta.key] || meta.fallback;
      config.title = localization[meta.titleKey];

      if (['attacks', 'weapons'].includes(type)) {
        config.getName = (id) => localization[id] || id;
        config.getDesc = (def) => {
          if (actor.mode1 && actor.mode2 && def.modes) {
            return Utils.createDualModeDescription(def, localization, actor);
          }
          return Utils.createAttackDescription(def, localization);
        };
      } else if (['devices', 'powers', 'specials'].includes(type)) {
        config.getName = (id, def) => Utils.createTriggerName(id, def, localization);
        config.getDesc = (def) => {
          if (actor.mode1 && actor.mode2 && def.modeRestriction) {
            return Utils.createModeRestrictedDescription(def, localization, actor);
          }
          return localization[def.Description] || '';
        };
      } else {
        config.getName = (id) => localization[id] || Utils.formatFallback(id);
        config.getDesc = (def) => {
          if (
            actor.mode1 &&
            actor.mode2 &&
            def.modeRestriction &&
            ['passives', 'passiveSpecials'].includes(type)
          ) {
            return Utils.createModeRestrictedDescription(def, localization, actor);
          }
          return localization[def.Description] || localization['Utils.NoDescription'] || 'Sem descrição.';
        };
      }
    });

    return configs;
  }, [actor, gameData, localization]);

  const handleSelectionChange = useCallback((type, selectedItems) => {
    setSelections((prev) => ({
      ...prev,
      [type]: selectedItems
    }));
  }, []);

  const globalSelectedIds = useMemo(() => {
    const ids = new Set();
    Object.values(selections).forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((it) => {
          if (!it) return;
          const id = typeof it === 'string' ? it : it.ID || it.id || null;
          if (id) ids.add(id);
        });
      }
    });
    return ids;
  }, [selections]);

  const progressSteps = useMemo(
    () =>
      Object.entries(selectionConfigs)
        .filter(([, config]) => config.number > 0 && Array.isArray(config.data) && config.data.length > 0)
        .map(([type, config]) => {
          const current = selections[type]?.length || 0;
          return {
            type,
            label: config.shortTitle,
            color: config.color,
            current,
            required: config.number,
            done: current === config.number
          };
        }),
    [selectionConfigs, selections]
  );

  const missingSteps = useMemo(() => progressSteps.filter((s) => !s.done), [progressSteps]);
  const confirmBlocked = !canConfirmCharacter;

  useEffect(() => {
    setIsComplete(missingSteps.length === 0);
  }, [missingSteps]);

  const scrollToSection = (type) => {
    const el = document.getElementById(`builder-section-${type}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRandomizeBuild = () => {
    const usedIds = new Set();
    const randomSelections = {};

    Object.entries(selectionConfigs).forEach(([type, config]) => {
      if (!Array.isArray(config.data) || config.data.length === 0 || !config.number) {
        randomSelections[type] = [];
        return;
      }

      const defMap = new Map();
      (config.definitions || []).forEach((d) => {
        defMap.set(d.ID, d);
      });

      const availableIds = config.data.filter((id) => !usedIds.has(id));
      const shuffledIds = [...availableIds];
      for (let i = shuffledIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
      }
      const chosenIds = shuffledIds.slice(0, config.number);

      chosenIds.forEach((id) => {
        usedIds.add(id);
      });
      randomSelections[type] = chosenIds.map((id) => defMap.get(id) || { ID: id });
    });

    setSelections(randomSelections);
    setBuildFeedback('🎲 Build sorteada!');
    setTimeout(() => setBuildFeedback(null), 2500);
  };

  const handleSaveFavoriteBuild = () => {
    const idMap = {};
    Object.entries(selections).forEach(([type, items]) => {
      idMap[type] = (items || []).map((item) => (typeof item === 'string' ? item : item.ID));
    });
    localStorage.setItem(storageBuildKey, JSON.stringify(idMap));
    setSavedBuildExists(true);
    setBuildFeedback('⭐ Build favorita salva!');
    setTimeout(() => setBuildFeedback(null), 2500);
  };

  const handleLoadFavoriteBuild = () => {
    try {
      const raw = localStorage.getItem(storageBuildKey);
      if (!raw) return;
      const savedIdMap = JSON.parse(raw);
      const loadedSelections = {};
      const usedIds = new Set();

      Object.entries(selectionConfigs).forEach(([type, config]) => {
        if (!Array.isArray(config.data) || config.data.length === 0 || !config.number) {
          loadedSelections[type] = [];
          return;
        }

        const defMap = new Map();
        (config.definitions || []).forEach((d) => {
          defMap.set(d.ID, d);
        });

        const savedIds = Array.isArray(savedIdMap[type]) ? savedIdMap[type] : [];
        const validIds = savedIds
          .filter((id) => config.data.includes(id) && !usedIds.has(id))
          .slice(0, config.number);

        validIds.forEach((id) => {
          usedIds.add(id);
        });
        loadedSelections[type] = validIds.map((id) => defMap.get(id) || { ID: id });
      });

      setSelections(loadedSelections);
      setBuildFeedback('📂 Build favorita carregada!');
      setTimeout(() => setBuildFeedback(null), 2500);
    } catch (e) {
      console.warn('Erro ao carregar build favorita:', e);
    }
  };

  const handleCreateCharacter = () => {
    const finalSelections = Object.fromEntries(
      Object.keys(selectionConfigs).map((type) => [type, selections[type] || []])
    );
    onCharacterCreate(finalSelections);
  };

  return (
    <section className="max-w-6xl mx-auto py-4 pb-10" aria-label="Montagem de personagem">
      <header className="text-center mb-4">
        <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary mb-3" onClick={onBack}>
          {localization['UI.Navigation.Back'] || '← Voltar'}
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-0.5">
          {localization[`Character.Name.${actor.ID}`] || actor.ID}
        </h1>
        <h2 className="text-base sm:text-lg font-medium text-kod-muted mb-3">
          {localization[`Character.Title.${actor.ID}`] || actor.ID}
        </h2>
        {localization[`Character.Description.${actor.ID}`] && (
          <div
            className="max-w-3xl mx-auto px-3 text-sm text-kod-main leading-relaxed"
            dangerouslySetInnerHTML={{
              __html: sanitizeHtml(localization[`Character.Description.${actor.ID}`])
            }}
          />
        )}
      </header>

      <CharacteristicCard actor={actor} localization={localization} deathCount={0} showReivolk={true} />

      {/* Barra Fixa de Progresso */}
      {progressSteps.length > 0 && (
        <nav
          aria-label="Progresso da montagem"
          className="kod-card sticky top-2 z-20 my-4 px-3 py-2 flex flex-wrap items-center justify-between gap-2 backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {progressSteps.map((step) => {
              const catStyle = getCategoryStyle(step.color);
              return (
                <button
                  key={step.type}
                  type="button"
                  onClick={() => scrollToSection(step.type)}
                  className={`kod-btn py-1 px-2 text-xs ${step.done ? 'kod-btn-success' : catStyle.btnOutline}`}
                  title={`Ir para ${step.label}`}
                >
                  {step.done ? '✓' : '○'} {step.label} {step.current}/{step.required}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-success font-bold ml-auto"
            disabled={!isComplete || confirmBlocked}
            onClick={handleCreateCharacter}
          >
            {confirmBlocked
              ? '⏳ Partida ativa'
              : isComplete
              ? '✅ Confirmar Personagem'
              : `Faltam ${missingSteps.length}`}
          </button>
        </nav>
      )}

      {/* Ações Rápidas: Sorteio e Build Favorita */}
      <div className="flex flex-wrap items-center justify-center gap-2 my-3">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15"
          onClick={handleRandomizeBuild}
        >
          🎲 {localization['UI.CharacterBuilder.Randomize'] || 'Preencher Aleatório'}
        </button>
        {savedBuildExists && (
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15"
            onClick={handleLoadFavoriteBuild}
          >
            📂 {localization['UI.CharacterBuilder.LoadBuild'] || 'Carregar Build Favorita'}
          </button>
        )}
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-secondary"
          onClick={handleSaveFavoriteBuild}
          disabled={!isComplete}
        >
          ⭐ {localization['UI.CharacterBuilder.SaveBuild'] || 'Salvar Build'}
        </button>
      </div>

      {buildFeedback && (
        <div className="text-center mb-3">
          <span className="kod-badge bg-kod-info text-zinc-950 px-3 py-1">{buildFeedback}</span>
        </div>
      )}

      {Object.entries(selectionConfigs).map(([type, config]) => (
        <div key={type} id={`builder-section-${type}`} className="scroll-mt-24">
          <SelectionSection
            type={type}
            config={config}
            actor={actor}
            localization={localization}
            globalSelectedIds={globalSelectedIds}
            initialSelected={selections[type] || EMPTY_ARRAY}
            onSelectionChange={handleSelectionChange}
          />
        </div>
      ))}

      <footer className="my-6 text-center space-y-2">
        {!isComplete && missingSteps.length > 0 && (
          <p className="text-xs text-kod-warning m-0">
            ⚠️ Falta completar:{' '}
            {missingSteps.map((s) => `${s.label} (${s.current}/${s.required})`).join(' • ')}
          </p>
        )}
        <button
          type="button"
          className="kod-btn kod-btn-lg kod-btn-success w-full max-w-xl"
          disabled={!isComplete || confirmBlocked}
          onClick={handleCreateCharacter}
          title={
            confirmBlocked
              ? localization['UI.CharacterBuilder.WaitForMatch'] ||
                'Aguarde a partida terminar para confirmar o personagem'
              : ''
          }
        >
          {confirmBlocked
            ? localization['UI.CharacterBuilder.WaitingMatch'] || '⏳ Aguarde a partida terminar'
            : localization['UI.CharacterBuilder.CreateCharacter'] || 'Criar Personagem'}
        </button>
      </footer>
    </section>
  );
};

export default CharacterBuilder;