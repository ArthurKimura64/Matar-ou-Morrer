import { createClient } from '@supabase/supabase-js';

/**
 * ============================================================================
 * CLIENTE DO BANCO DE DADOS SUPABASE (supabaseClient.js)
 * ============================================================================
 * Inicialização segura sem top-level await:
 * - Se VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY existirem no build, o cliente
 *   nasce imediatamente.
 * - Caso contrário, `initSupabase()` busca `/api/public-config` dentro do ciclo
 *   do React (permitindo exibir erro amigável com botão de tentar novamente).
 * ============================================================================
 */

const CLIENT_OPTIONS = {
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
};

export const supabaseConfig = {
  url: import.meta.env.VITE_SUPABASE_URL || '',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || ''
};

let clientInstance =
  supabaseConfig.url && supabaseConfig.anonKey
    ? createClient(supabaseConfig.url, supabaseConfig.anonKey, CLIENT_OPTIONS)
    : null;

let onlineListenerBound = false;

function bindOnlineRefreshListener() {
  if (onlineListenerBound || typeof window === 'undefined') return;
  onlineListenerBound = true;

  window.addEventListener('online', () => {
    setTimeout(async () => {
      if (!clientInstance) return;
      try {
        const {
          data: { session }
        } = await clientInstance.auth.getSession();
        if (!session?.expires_at) return;

        const nowInSeconds = Math.floor(Date.now() / 1000);
        if (session.expires_at - nowInSeconds < 120) {
          await clientInstance.auth.refreshSession();
        }
      } catch (error) {
        console.warn('⚠️ Aviso ao verificar sessão após reconexão:', error);
      }
    }, 300);
  });
}

if (clientInstance) {
  bindOnlineRefreshListener();
}

export async function initSupabase() {
  if (clientInstance) return clientInstance;

  const response = await fetch('/api/public-config');
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Servidor de configuração (/api/public-config) indisponível no momento.');
  }

  const runtimeConfig = await response.json();
  if (!response.ok) {
    throw new Error(runtimeConfig.error || 'Não foi possível carregar a configuração pública do Supabase.');
  }

  supabaseConfig.url = supabaseConfig.url || runtimeConfig.supabaseUrl || '';
  supabaseConfig.anonKey = supabaseConfig.anonKey || runtimeConfig.supabaseAnonKey || '';

  if (!supabaseConfig.url || !supabaseConfig.anonKey) {
    throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar configuradas.');
  }

  clientInstance = createClient(supabaseConfig.url, supabaseConfig.anonKey, CLIENT_OPTIONS);
  bindOnlineRefreshListener();
  return clientInstance;
}

// Proxy transparente mantém compatibilidade com `import { supabase } from '../config/supabaseClient'`
export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      if (!clientInstance) {
        throw new Error('Supabase ainda não foi inicializado. Aguarde initSupabase().');
      }
      const value = clientInstance[prop];
      return typeof value === 'function' ? value.bind(clientInstance) : value;
    }
  }
);
