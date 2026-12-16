import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import authService from '../../services/authService';
import { isTestEnvironment } from './testEnv';
import { buildTestSuites } from './testSuites';

const STATUS_BADGE = {
  idle: { className: 'bg-kod-sec text-kod-main', label: 'Aguardando' },
  running: { className: 'bg-kod-info text-zinc-950', label: 'Executando...' },
  passed: { className: 'bg-kod-success text-white', label: 'Passou' },
  failed: { className: 'bg-kod-danger text-white', label: 'Falhou' },
  skipped: { className: 'bg-kod-warning text-zinc-950', label: 'Pulado' }
};

const TestRunnerPage = ({ user, gameData, localization = {}, onBack }) => {
  const [authorized, setAuthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState({});
  const [onlyFailures, setOnlyFailures] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const isMountedRef = useRef(true);
  const cancelRunRef = useRef(false);

  const testEnvActive = isTestEnvironment();

  useEffect(() => {
    isMountedRef.current = true;
    cancelRunRef.current = false;
    return () => {
      isMountedRef.current = false;
      cancelRunRef.current = true;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const verifyAccess = async () => {
      if (!testEnvActive || !user?.id) {
        if (isMounted) {
          setAuthorized(false);
          setCheckingAccess(false);
        }
        return;
      }

      try {
        const isAdmin = await authService.checkIsAdmin();
        if (isMounted) {
          setAuthorized(Boolean(isAdmin));
        }
      } catch (err) {
        console.error('Erro ao verificar acesso ao laboratório de testes:', err);
        if (isMounted) {
          setAuthorized(false);
        }
      } finally {
        if (isMounted) {
          setCheckingAccess(false);
        }
      }
    };

    verifyAccess();
    return () => {
      isMounted = false;
    };
  }, [testEnvActive, user?.id]);

  const suites = useMemo(
    () => (authorized ? buildTestSuites({ gameData, localization, currentUser: user }) : []),
    [authorized, gameData, localization, user]
  );

  const runSingleTest = useCallback(async (suiteId, test) => {
    if (!isMountedRef.current || cancelRunRef.current) return;
    const key = `${suiteId}::${test.id}`;

    setResults((prev) => ({
      ...prev,
      [key]: { status: 'running', detail: '', durationMs: 0 }
    }));

    const start = performance.now();
    try {
      const detail = await test.run();
      if (!isMountedRef.current) return;
      const durationMs = Math.round(performance.now() - start);
      setResults((prev) => ({
        ...prev,
        [key]: { status: 'passed', detail: detail || 'OK', durationMs }
      }));
    } catch (err) {
      if (!isMountedRef.current) return;
      const durationMs = Math.round(performance.now() - start);
      const status = err?.isSkip ? 'skipped' : 'failed';
      setResults((prev) => ({
        ...prev,
        [key]: { status, detail: err?.message || String(err), durationMs }
      }));
    }
  }, []);

  const runSuites = useCallback(
    async (suitesToRun) => {
      cancelRunRef.current = false;
      setIsRunning(true);
      try {
        for (const suite of suitesToRun) {
          if (cancelRunRef.current || !isMountedRef.current) break;
          for (const test of suite.tests) {
            if (cancelRunRef.current || !isMountedRef.current) break;
            await runSingleTest(suite.id, test);
          }
        }
      } finally {
        if (isMountedRef.current) {
          setIsRunning(false);
        }
      }
    },
    [runSingleTest]
  );

  const handleRunOne = useCallback(
    async (suiteId, test) => {
      if (isRunning) return;
      cancelRunRef.current = false;
      setIsRunning(true);
      try {
        await runSingleTest(suiteId, test);
      } finally {
        if (isMountedRef.current) {
          setIsRunning(false);
        }
      }
    },
    [isRunning, runSingleTest]
  );

  const handleRunAll = () => {
    setResults({});
    runSuites(suites);
  };

  const summary = useMemo(() => {
    const allTests = suites.flatMap((s) => s.tests.map((t) => `${s.id}::${t.id}`));
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let running = 0;

    allTests.forEach((key) => {
      const st = results[key]?.status;
      if (st === 'passed') passed++;
      else if (st === 'failed') failed++;
      else if (st === 'skipped') skipped++;
      else if (st === 'running') running++;
    });

    const completed = passed + failed + skipped;
    const percent = allTests.length > 0 ? Math.round((completed / allTests.length) * 100) : 0;

    return { total: allTests.length, passed, failed, skipped, running, completed, percent };
  }, [suites, results]);

  const handleCopyReport = () => {
    const lines = [
      `Relatório de Testes KOD — ${new Date().toLocaleString('pt-BR')}`,
      `Host: ${window.location.hostname}`,
      `Resumo: ${summary.passed}/${summary.total} passaram | ${summary.failed} falharam | ${summary.skipped} pulados`,
      ''
    ];

    suites.forEach((suite) => {
      lines.push(`=== ${suite.title} ===`);
      suite.tests.forEach((test) => {
        const r = results[`${suite.id}::${test.id}`];
        const status = r ? r.status.toUpperCase() : 'IDLE';
        const ms = r ? ` (${r.durationMs}ms)` : '';
        const detail = r?.detail ? ` -> ${r.detail}` : '';
        lines.push(`[${status}] ${test.name}${ms}${detail}`);
      });
      lines.push('');
    });

    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(lines.join('\n'))
      .then(() => {
        setCopiedReport(true);
        setTimeout(() => setCopiedReport(false), 2000);
      })
      .catch((err) => {
        console.warn('Não foi possível copiar o relatório:', err);
      });
  };

  if (checkingAccess) {
    return (
      <section className="max-w-5xl mx-auto py-16 text-center">
        <div role="status" aria-live="polite">
          <span className="kod-spinner w-7 h-7 text-kod-warning" aria-hidden="true" />
          <p className="text-sm text-kod-main mt-3">Verificando permissões de administrador...</p>
        </div>
      </section>
    );
  }

  if (!authorized) {
    return (
      <section className="max-w-md mx-auto py-16 px-4" aria-label="Acesso restrito">
        <div className="kod-card border-2 border-kod-danger p-6 text-center">
          <h4 className="text-lg font-bold text-kod-danger mb-2">🔒 Acesso Restrito</h4>
          <p className="text-sm text-kod-main mb-4">
            O Laboratório de Testes só fica disponível para contas de Administrador em ambiente de teste.
          </p>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
            ← Voltar ao Menu
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto py-4 pb-12 space-y-4" aria-label="Laboratório de Testes Automatizados">
      <header className="kod-card border-kod-warning/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-kod-warning m-0">🧪 Laboratório de Testes Automatizados</h1>
          <small className="text-xs text-kod-muted">
            Ambiente: <strong>{window.location.hostname}</strong> • {suites.length} suítes ({summary.total} testes) •
            Salas sandbox são apagadas automaticamente
          </small>
        </div>
        <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
          ← Voltar ao Menu
        </button>
      </header>

      <section className="kod-card p-4 space-y-3" aria-label="Controles de execução">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="kod-btn kod-btn-success" disabled={isRunning} onClick={handleRunAll}>
              {isRunning
                ? `⏳ Executando (${summary.completed}/${summary.total})...`
                : '▶ Executar Todos os Testes'}
            </button>

            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={isRunning || Object.keys(results).length === 0}
              onClick={handleCopyReport}
            >
              {copiedReport ? '✅ Copiado!' : '📋 Copiar Relatório'}
            </button>

            <label className="inline-flex items-center gap-2 text-xs text-kod-main ml-1 cursor-pointer">
              <input
                id="filter-only-failures"
                type="checkbox"
                className="w-4 h-4 accent-kod-danger"
                checked={onlyFailures}
                onChange={(e) => setOnlyFailures(e.target.checked)}
              />
              <span>Mostrar só falhas</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="kod-badge bg-kod-sec text-kod-main">Total: {summary.total}</span>
            <span className="kod-badge bg-kod-success text-white">✅ {summary.passed}</span>
            <span className="kod-badge bg-kod-danger text-white">❌ {summary.failed}</span>
            {summary.skipped > 0 && (
              <span className="kod-badge bg-kod-warning text-zinc-950">⏭️ {summary.skipped}</span>
            )}
          </div>
        </div>

        {summary.completed > 0 && (
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                summary.failed > 0 ? 'bg-kod-danger' : 'bg-kod-success'
              }`}
              role="progressbar"
              aria-valuenow={summary.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{ width: `${summary.percent}%` }}
            />
          </div>
        )}
      </section>

      <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/10 px-4 py-2.5 text-xs text-kod-main">
        💡 <strong>Cobertura completa:</strong> As Suítes 6, 7 e 8 executam testes reais de caixa preta no Supabase
        (criando salas sandbox e 3 contas bot temporárias) e apagam tudo automaticamente ao final sem afetar o ranking
        nem o histórico.
      </div>

      <div className="space-y-3">
        {suites.map((suite) => {
          const suiteStats = suite.tests.reduce(
            (acc, t) => {
              const st = results[`${suite.id}::${t.id}`]?.status;
              if (st === 'passed') acc.passed++;
              else if (st === 'failed') acc.failed++;
              else if (st === 'skipped') acc.skipped++;
              return acc;
            },
            { passed: 0, failed: 0, skipped: 0 }
          );

          const visibleTests = onlyFailures
            ? suite.tests.filter((t) => results[`${suite.id}::${t.id}`]?.status === 'failed')
            : suite.tests;

          if (onlyFailures && visibleTests.length === 0) return null;

          return (
            <article key={suite.id} className="kod-card overflow-hidden">
              <header className="kod-card-header px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-white m-0">{suite.title}</h2>
                    <span className="kod-badge bg-kod-sec text-kod-main text-[11px]">
                      {suiteStats.passed}/{suite.tests.length} OK
                    </span>
                    {suiteStats.failed > 0 && (
                      <span className="kod-badge bg-kod-danger text-white text-[11px]">
                        {suiteStats.failed} falha(s)
                      </span>
                    )}
                  </div>
                  <small className="text-xs text-kod-muted">{suite.description}</small>
                </div>

                <button
                  type="button"
                  className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning"
                  disabled={isRunning}
                  onClick={() => runSuites([suite])}
                >
                  ▶ Rodar suíte
                </button>
              </header>

              <div className="p-3 space-y-2">
                {visibleTests.map((test) => {
                  const res = results[`${suite.id}::${test.id}`] || { status: 'idle', detail: '', durationMs: 0 };
                  const badge = STATUS_BADGE[res.status] || STATUS_BADGE.idle;

                  return (
                    <div
                      key={test.id}
                      className="p-2.5 rounded-lg border border-kod-border bg-kod-card-inner space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-kod-main">{test.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {res.durationMs > 0 && (
                            <small className="text-xs text-kod-muted tabular-nums">{res.durationMs}ms</small>
                          )}
                          <span className={`kod-badge ${badge.className}`}>{badge.label}</span>
                          <button
                            type="button"
                            className="kod-btn kod-btn-secondary py-0.5 px-2 text-xs"
                            disabled={isRunning}
                            onClick={() => handleRunOne(suite.id, test)}
                            title="Executar apenas este teste"
                            aria-label={`Executar teste ${test.name}`}
                          >
                            ▶
                          </button>
                        </div>
                      </div>

                      {res.detail && (
                        <small
                          className={`block text-xs ${
                            res.status === 'failed'
                              ? 'text-kod-danger'
                              : res.status === 'skipped'
                              ? 'text-kod-warning'
                              : 'text-kod-muted'
                          }`}
                        >
                          {res.detail}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default TestRunnerPage;
