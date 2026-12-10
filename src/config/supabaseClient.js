import { createClient } from '@supabase/supabase-js';

/**
 * ============================================================================
 * CLIENTE DO BANCO DE DADOS SUPABASE (supabaseClient.js)
 * ============================================================================
 * 1. Conecta o jogo ao seu projeto no Supabase usando as chaves do arquivo .env.
 * 2. Deixa o autoRefreshToken nativo do Supabase cuidar da troca de abas
 *    (evitando conflito de lock entre duas abas abertas no mesmo navegador).
 * ============================================================================
 */

const buildTimeConfig = {
  url: import.meta.env.VITE_SUPABASE_URL,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY
};

async function loadSupabaseConfig() {
  if (buildTimeConfig.url && buildTimeConfig.anonKey) {
    return buildTimeConfig;
  }

  const response = await fetch('/api/public-config');
  const runtimeConfig = await response.json();

  if (!response.ok) {
    throw new Error(runtimeConfig.error || 'Não foi possível carregar a configuração pública do Supabase.');
  }

  const config = {
    url: buildTimeConfig.url || runtimeConfig.supabaseUrl,
    anonKey: buildTimeConfig.anonKey || runtimeConfig.supabaseAnonKey
  };

  if (!config.url || !config.anonKey) {
    throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar configuradas.');
  }

  return config;
}

export const supabaseConfig = await loadSupabaseConfig();

export const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey, {
  realtime: {
    params: {
      eventsPerSecond: 10
    },
    heartbeatIntervalMs: 15000,
    reconnectAfterMs: (tries) => Math.min(tries * 1500, 30000)
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true
  },
  db: {
    schema: 'public'
  }
});

// Renova apenas quando a internet cai e volta (com pequeno atraso para evitar fila de locks)
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    setTimeout(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.expires_at) return;

        const nowInSeconds = Math.floor(Date.now() / 1000);
        if (session.expires_at - nowInSeconds < 120) {
          await supabase.auth.refreshSession();
        }
      } catch (error) {
        console.warn('⚠️ Aviso ao verificar sessão após reconexão:', error);
      }
    }, 300);
  });
}