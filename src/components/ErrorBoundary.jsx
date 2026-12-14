import React from 'react';
import { PlayerPersistence } from '../utils/playerPersistence';

/**
 * Captura erros inesperados na árvore React para evitar tela branca travada.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado na interface.'
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Erro capturado pelo ErrorBoundary:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    PlayerPersistence.clearPlayerData();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen w-full flex items-center justify-center p-4">
          <section className="kod-card border-2 border-kod-danger p-6 text-center w-full max-w-[480px]">
            <div className="text-4xl" aria-hidden="true">
              ⚠️
            </div>
            <h4 className="text-lg font-bold text-kod-danger mt-2 mb-2">Ops! Algo deu errado</h4>
            <p className="text-sm text-kod-main mb-4">
              Ocorreu um erro inesperado na tela. Você pode tentar recarregar o jogo normalmente.
            </p>
            <div className="rounded-kod-btn bg-kod-input border border-kod-border p-3 text-left text-xs text-kod-muted mb-4 break-words">
              <code>{this.state.errorMessage}</code>
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" className="kod-btn kod-btn-primary w-full" onClick={this.handleReload}>
                🔄 Recarregar Jogo
              </button>
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning w-full"
                onClick={this.handleResetAndReload}
              >
                🧹 Limpar dados da sala local e recarregar
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;