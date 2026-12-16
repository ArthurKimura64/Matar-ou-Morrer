import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const LAST_SEEN_VERSION_KEY = 'kod_last_seen_changelog_version';
const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;

let clientCache = {
  timestamp: 0,
  updates: null
};

const INLINE_TOKEN_REGEX = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

function formatUpdateDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return '';
  }
}

/**
 * Renderiza **negrito**, *itálico* e `código` em React puro (sem dangerouslySetInnerHTML).
 */
function renderInlineMarkdown(text) {
  if (!text) return null;
  const parts = String(text).split(INLINE_TOKEN_REGEX);
  const seen = new Map();

  return parts.map((part) => {
    if (!part) return null;
    const count = (seen.get(part) || 0) + 1;
    seen.set(part, count);
    const tokenKey = `${part}-${count}`;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={tokenKey}
          className="px-1 py-0.5 rounded bg-sky-400/15 border border-sky-300/30 text-sky-200 text-[11px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={tokenKey} className="text-white font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={tokenKey} className="text-sky-200/95 not-italic font-medium">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={tokenKey}>{part}</React.Fragment>;
  });
}

/**
 * Converte o corpo da mensagem do commit em blocos estruturados
 * (seções separadas por ---, subtítulos, parágrafos e listas).
 */
function parseCommitBodyBlocks(body) {
  if (!body) return [];
  const lines = String(body).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let currentList = null;
  let nextBlockId = 0;
  let nextItemId = 0;

  const createBlockId = (type) => {
    nextBlockId += 1;
    return `${type}-${nextBlockId}`;
  };

  const flushList = () => {
    if (currentList && currentList.length > 0) {
      blocks.push({ id: createBlockId('list'), type: 'list', items: currentList });
    }
    currentList = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    if (/^-{3,}$|^_{3,}$|^\*{3,}$/.test(trimmed)) {
      flushList();
      if (blocks.length > 0 && blocks[blocks.length - 1].type !== 'divider') {
        blocks.push({ id: createBlockId('divider'), type: 'divider' });
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^(?:\*|-)\s+(.+)$/);
    if (bulletMatch) {
      if (!currentList) currentList = [];
      nextItemId += 1;
      currentList.push({ id: `item-${nextItemId}`, text: bulletMatch[1].trim() });
      continue;
    }

    flushList();

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ id: createBlockId('heading'), type: 'heading', text: headingMatch[1].trim() });
      continue;
    }

    // Linha curta logo após divisória (ou início) sem ponto final -> subtítulo de seção (ex: "🗺️ Novo Mapa...")
    const prevBlock = blocks[blocks.length - 1];
    const isShortHeader =
      trimmed.length <= 75 &&
      !trimmed.endsWith('.') &&
      !trimmed.endsWith(':') &&
      (blocks.length === 0 || prevBlock?.type === 'divider');

    if (isShortHeader) {
      blocks.push({ id: createBlockId('heading'), type: 'heading', text: trimmed });
    } else {
      blocks.push({ id: createBlockId('paragraph'), type: 'paragraph', text: trimmed });
    }
  }

  flushList();

  while (blocks.length > 0 && blocks[blocks.length - 1].type === 'divider') {
    blocks.pop();
  }

  return blocks;
}

const UpdateNotesBar = () => {
  const [open, setOpen] = useState(false);
  const [updates, setUpdates] = useState(() => clientCache.updates || []);
  const [loading, setLoading] = useState(() => !clientCache.updates);
  const [error, setError] = useState('');
  const [selectedVersion, setSelectedVersion] = useState(() => clientCache.updates?.[0]?.version || null);
  const [hasUnread, setHasUnread] = useState(false);

  const containerRef = useRef(null);

  const closePanel = useCallback(() => setOpen(false), []);
  useEscapeKey(open, closePanel);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const fetchChangelog = useCallback(async (force = false) => {
    if (!force && clientCache.updates && Date.now() - clientCache.timestamp < CLIENT_CACHE_TTL_MS) {
      setUpdates(clientCache.updates);
      setSelectedVersion((prev) => prev || clientCache.updates[0]?.version || null);
      const cachedLatest = clientCache.updates[0]?.version;
      if (cachedLatest) {
        try {
          setHasUnread(localStorage.getItem(LAST_SEEN_VERSION_KEY) !== cachedLatest);
        } catch {
          setHasUnread(false);
        }
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/changelog');
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Rota /api/changelog indisponível neste servidor.');
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao carregar notas de atualização.');
      }

      const list = Array.isArray(data.updates) ? data.updates : [];
      clientCache = { timestamp: Date.now(), updates: list };
      setUpdates(list);
      setSelectedVersion((prev) => (prev && list.some((u) => u.version === prev) ? prev : list[0]?.version || null));

      const latest = list[0]?.version;
      if (latest) {
        try {
          const seen = localStorage.getItem(LAST_SEEN_VERSION_KEY);
          setHasUnread(seen !== latest);
        } catch {
          setHasUnread(false);
        }
      }
    } catch (err) {
      setError(err.message || 'Falha ao buscar atualizações.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChangelog(false);
  }, [fetchChangelog]);

  const latestVersion = updates[0]?.version || null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next && latestVersion) {
      setHasUnread(false);
      try {
        localStorage.setItem(LAST_SEEN_VERSION_KEY, latestVersion);
      } catch {
        /* ignora erro de storage */
      }
    }
  };

  const activeUpdate = useMemo(
    () => updates.find((u) => u.version === selectedVersion) || updates[0] || null,
    [updates, selectedVersion]
  );

  const parsedBlocks = useMemo(
    () => parseCommitBodyBlocks(activeUpdate?.body || ''),
    [activeUpdate?.body]
  );

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Mini barra fechada no canto superior esquerdo */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Ver notas de atualizações do jogo"
        className={`kod-btn kod-btn-sm flex items-center gap-2 transition-colors ${
          open
            ? 'kod-btn-outline border-sky-300/80 bg-sky-950/70 text-white'
            : 'kod-btn-outline border-sky-400/45 text-kod-main hover:border-sky-300'
        }`}
      >
        <span aria-hidden="true">📋</span>
        <span className="text-xs font-semibold">
          {latestVersion ? `v${latestVersion}` : 'Novidades'}
        </span>
        <span className="hidden sm:inline text-[11px] text-kod-muted font-normal">
          Atualizações
        </span>
        {hasUnread && !open && (
          <>
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] animate-pulse"
            />
            <span className="sr-only">Nova atualização disponível</span>
          </>
        )}
        <small aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
          ▾
        </small>
      </button>

      {/* Painel recolhível flutuante */}
      {open && (
        <section
          aria-label="Notas de Atualização"
          className="kod-card absolute left-0 top-full mt-1.5 w-[min(92vw,520px)] max-h-[75vh] z-50 flex flex-col overflow-hidden border-sky-400/50 shadow-2xl animate-[fadeIn_0.14s_ease-out]"
        >
          <header className="kod-card-header px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white m-0 flex items-center gap-1.5">
                <span aria-hidden="true">🚀</span>
                <span>Notas de Atualização</span>
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => fetchChangelog(true)}
                disabled={loading}
                className="kod-btn kod-btn-secondary w-7 h-7 p-0 text-xs"
                title="Atualizar notas"
                aria-label="Atualizar notas"
              >
                🔄
              </button>
              <button
                type="button"
                onClick={closePanel}
                className="kod-btn kod-btn-secondary w-7 h-7 p-0 text-xs"
                aria-label="Fechar notas de atualização"
              >
                ✕
              </button>
            </div>
          </header>

          {/* Seletor de versões maiores (0.3.0, 0.2.0, 0.1.0...) */}
          {updates.length > 1 && (
            <nav
              aria-label="Escolher versão"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-kod-surface/80 border-b border-kod-border overflow-x-auto shrink-0"
            >
              {updates.map((u, idx) => {
                const isSelected = activeUpdate?.version === u.version;
                return (
                  <button
                    key={u.version}
                    type="button"
                    onClick={() => setSelectedVersion(u.version)}
                    className={`kod-btn py-1 px-2.5 text-xs shrink-0 ${
                      isSelected
                        ? 'bg-sky-400/25 border-sky-300 text-sky-100 font-bold'
                        : 'kod-btn-secondary text-kod-muted'
                    }`}
                  >
                    v{u.version}
                    {idx === 0 && (
                      <span className="ml-1 px-1 rounded bg-sky-400 text-zinc-950 text-[9px] font-extrabold">
                        NOVA
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Conteúdo da versão selecionada */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 text-left">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-kod-muted">
                <span className="kod-spinner text-sky-400" aria-hidden="true" />
                <span>Buscando notas no GitHub...</span>
              </div>
            ) : error ? (
              <div className="rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 p-3 text-xs text-kod-main space-y-2">
                <p className="m-0">⚠️ {error}</p>
                <button
                  type="button"
                  className="kod-btn kod-btn-sm kod-btn-outline"
                  onClick={() => fetchChangelog(true)}
                >
                  🔄 Tentar novamente
                </button>
              </div>
            ) : !activeUpdate ? (
              <p className="text-center text-xs text-kod-muted py-8 m-0">
                Nenhuma atualização principal encontrada ainda.
              </p>
            ) : (
              <article className="space-y-3">
                <div className="pb-2.5 border-b border-kod-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="kod-badge bg-sky-400/20 border border-sky-300/60 text-sky-200 font-bold">
                      v{activeUpdate.version}
                    </span>
                    {activeUpdate.date && (
                      <time dateTime={activeUpdate.date} className="text-[11px] text-kod-muted">
                        {formatUpdateDate(activeUpdate.date)}
                      </time>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white m-0 leading-snug">
                    {activeUpdate.title}
                  </h3>
                </div>

                {parsedBlocks.length === 0 ? (
                  <p className="text-xs text-kod-muted m-0">
                    Versão inicial / marco publicado sem descrição detalhada adicional.
                  </p>
                ) : (
                  <div className="space-y-2.5 text-xs leading-relaxed text-kod-main">
                    {parsedBlocks.map((block) => {
                      if (block.type === 'divider') {
                        return <hr key={block.id} className="border-kod-border/70 my-2.5" />;
                      }
                      if (block.type === 'heading') {
                        return (
                          <h4 key={block.id} className="text-xs sm:text-sm font-bold text-sky-300 m-0 pt-1">
                            {renderInlineMarkdown(block.text)}
                          </h4>
                        );
                      }
                      if (block.type === 'list') {
                        return (
                          <ul key={block.id} className="list-disc pl-4 m-0 space-y-1.5 text-kod-main/95">
                            {block.items.map((item) => (
                              <li key={item.id} className="leading-relaxed">
                                {renderInlineMarkdown(item.text)}
                              </li>
                            ))}
                          </ul>
                        );
                      }
                      return (
                        <p key={block.id} className="m-0 text-kod-muted">
                          {renderInlineMarkdown(block.text)}
                        </p>
                      );
                    })}
                  </div>
                )}
              </article>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

export default memo(UpdateNotesBar);
