import Counter from '../../components/Counter';
import SquaresCounter from '../../components/SquaresCounter';

const AdditionalCounters = ({ additionalCounters, onCounterChange, localization = {} }) => {
  if (!additionalCounters) return null;

  const numericEntries = Object.entries(additionalCounters).filter(
    ([key, data]) =>
      key !== '_notes' && typeof data === 'object' && data !== null && data.current !== undefined
  );

  if (numericEntries.length === 0) {
    return null;
  }

  const handleCounterChange = (counterId, newValue) => {
    const counter = additionalCounters[counterId];
    if (!counter) return;

    const min = counter.min ?? 0;
    const hasMax = counter.max !== null && counter.max !== undefined;
    const validValue = hasMax ? Math.max(min, Math.min(newValue, counter.max)) : Math.max(min, newValue);

    onCounterChange({
      ...additionalCounters,
      [counterId]: {
        ...counter,
        current: validValue
      }
    });
  };

  return (
    <section
      className="my-4"
      aria-label={localization['UI.CharacterSheet.AdditionalCounters'] || 'Contadores Especiais'}
    >
      <h4 className="text-base font-bold text-kod-info text-center mb-3">
        {localization['UI.CharacterSheet.AdditionalCounters'] || 'Contadores Especiais'}
      </h4>

      <div className="flex flex-wrap justify-center items-start gap-3 text-center">
        {numericEntries.map(([key, counterData]) => {
          const title = `${counterData.icon || '📊'} ${counterData.label || key}`;
          const hasFiniteMax =
            counterData.max !== null && counterData.max !== undefined && Number.isFinite(Number(counterData.max));
          const isClassic =
            key === 'vida' || key === 'mortes' || counterData.type === 'classic' || !hasFiniteMax;

          if (isClassic) {
            return (
              <Counter
                key={key}
                id={key}
                title={title}
                value={counterData.current ?? 0}
                min={counterData.min ?? 0}
                max={hasFiniteMax ? Number(counterData.max) : null}
                onChange={(value) => handleCounterChange(key, value)}
              />
            );
          }

          return (
            <SquaresCounter
              key={key}
              id={key}
              title={title}
              value={counterData.current ?? 0}
              min={counterData.min ?? 0}
              max={Number(counterData.max)}
              displayMode="accumulated"
              onChange={(newVal) => handleCounterChange(key, newVal)}
              localization={localization}
            />
          );
        })}
      </div>
    </section>
  );
};

export default AdditionalCounters;
