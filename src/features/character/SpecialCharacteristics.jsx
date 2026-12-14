import React from 'react';
import { sanitizeHtml } from '../../utils/sanitize';

const SpecialCharacteristics = ({
  actor,
  gameData,
  localization = {},
  additionalCounters = {},
  onCounterChange
}) => {
  const nonCounterCharacteristics =
    actor?.SpecialCharacteristics?.filter((specialId) => {
      const spec = gameData?.SpecialDefinitions?.find((s) => s.ID === specialId);
      return spec && spec.Type !== 'counter';
    }) || [];

  if (nonCounterCharacteristics.length === 0) {
    return null;
  }

  const handleTextboxChange = (specialId, textValue) => {
    if (!onCounterChange) return;
    const currentNotes =
      typeof additionalCounters?._notes === 'object' && additionalCounters._notes !== null
        ? additionalCounters._notes
        : {};

    onCounterChange({
      ...additionalCounters,
      _notes: {
        ...currentNotes,
        [specialId]: textValue
      }
    });
  };

  return (
    <section
      className="flex flex-wrap justify-center gap-4 my-4"
      aria-label="Anotações especiais do personagem"
    >
      {nonCounterCharacteristics.map((specialId) => {
        const spec = gameData.SpecialDefinitions?.find((s) => s.ID === specialId);
        if (!spec || spec.Type !== 'textbox') return null;

        const title =
          localization[spec.Title] ||
          spec.Title ||
          localization['UI.SpecialCharacteristics.Default'] ||
          'Característica Especial';

        const savedText =
          typeof additionalCounters?._notes?.[specialId] === 'string'
            ? additionalCounters._notes[specialId]
            : typeof additionalCounters?.[specialId] === 'string'
            ? additionalCounters[specialId]
            : '';

        return (
          <article key={specialId} className="w-full md:w-[46%]">
            <div className="kod-card p-3 flex flex-col items-center">
              <label
                htmlFor={`special-note-${specialId}`}
                className="text-sm font-bold text-white mb-2"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(title) }}
              />
              <textarea
                id={`special-note-${specialId}`}
                rows="4"
                className="kod-input resize-y"
                placeholder={
                  spec.Placeholder ||
                  localization['UI.SpecialCharacteristics.Placeholder'] ||
                  'Digite aqui...'
                }
                value={savedText}
                onChange={(e) => handleTextboxChange(specialId, e.target.value)}
              />
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default SpecialCharacteristics;