const SOUND_PREF_KEY = 'kod_sound_alerts';

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function isSoundAlertsEnabled() {
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setSoundAlertsEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    /* ignora erro de storage */
  }
}

function scheduleNotesOnRunningContext(ctx, notes) {
  try {
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    notes.forEach(({ freq, delay = 0, duration = 0.14, gain = 0.07, type = 'sine' }) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);

      amp.gain.setValueAtTime(0.0001, now + delay);
      amp.gain.exponentialRampToValueAtTime(gain, now + delay + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    });
  } catch {
    /* navegador bloqueou áudio antes de interação do usuário */
  }
}

function playNotes(notes = [], vibratePattern = null) {
  if (!isSoundAlertsEnabled()) return;

  try {
    if (vibratePattern && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(vibratePattern);
    }
  } catch {
    /* ignora navegadores sem permissão de vibração */
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    scheduleNotesOnRunningContext(ctx, notes);
    return;
  }

  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    const requestedAt = Date.now();
    ctx
      .resume()
      .then(() => {
        // Evita empilhar alertas antigos que só tocariam minutos depois no próximo clique
        if (Date.now() - requestedAt <= 400) {
          scheduleNotesOnRunningContext(ctx, notes);
        }
      })
      .catch(() => {});
  }
}

export function playTurnAlert() {
  playNotes(
    [
      { freq: 523.25, delay: 0, duration: 0.13, gain: 0.065, type: 'triangle' },
      { freq: 659.25, delay: 0.11, duration: 0.18, gain: 0.075, type: 'triangle' }
    ],
    [70]
  );
}

export function playCombatAlert() {
  playNotes(
    [
      { freq: 440, delay: 0, duration: 0.12, gain: 0.075, type: 'triangle' },
      { freq: 587.33, delay: 0.1, duration: 0.16, gain: 0.085, type: 'triangle' }
    ],
    [90, 50, 90]
  );
}
