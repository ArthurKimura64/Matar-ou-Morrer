import React, { useCallback, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import './styles/themes.css';
import './styles/global.css';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './context/ToastContext';
import { initSupabase } from './config/supabaseClient';

const AppBootstrap = () => {
  const [AppComponent, setAppComponent] = useState(null);
  const [bootError, setBootError] = useState(null);

  const startApp = useCallback(async () => {
    setBootError(null);
    try {
      const [, mod] = await Promise.all([initSupabase(), import('./App')]);
      setAppComponent(() => mod.default);
    } catch (err) {
      console.error('Erro ao inicializar a aplicação:', err);
      setBootError(err?.message || 'Não foi possível conectar ao servidor do jogo.');
    }
  }, []);

  useEffect(() => {
    startApp();
  }, [startApp]);

  if (bootError) {
    return (
      <main className="min-h-screen w-full flex items-center justify-center p-4">
        <section className="kod-card border-2 border-kod-danger p-6 text-center w-full max-w-115">
          <div className="text-4xl mb-2" aria-hidden="true">
            ⚠️
          </div>
          <h1 className="text-lg font-bold text-kod-danger mb-2">Erro ao iniciar o jogo</h1>
          <p className="text-sm text-kod-main mb-4">{bootError}</p>
          <button type="button" className="kod-btn kod-btn-primary px-5" onClick={startApp}>
            🔄 Tentar novamente
          </button>
        </section>
      </main>
    );
  }

  if (!AppComponent) {
    return (
      <main className="min-h-screen w-full flex items-center justify-center p-4">
        <div className="text-center" role="status" aria-live="polite">
          <span className="kod-spinner w-8 h-8 text-kod-primary" aria-hidden="true" />
          <p className="mt-3 text-sm text-kod-main">Iniciando Kill or Die...</p>
        </div>
      </main>
    );
  }

  return <AppComponent />;
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <AppBootstrap />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
