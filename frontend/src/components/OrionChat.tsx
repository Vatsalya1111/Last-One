import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Trash2, Cpu, Maximize2, Minimize2 } from 'lucide-react';
import { useT } from '../locales/i18n';
import { useGame } from '../store/gameStore';
import { useUI } from '../store/uiStore';
import { askOrion, currentKnowledge } from '../features/ai/orionService';
import { stageFor, suggestionsFor } from '../features/ai/orionBrain';

/** ORION conversation panel, used in the dashboard modal and the in-game side panel. */
export default function OrionChat({ compact, onToggleSize, expanded }: { compact?: boolean; onToggleSize?: () => void; expanded?: boolean }) {
  const { t, lang } = useT();
  const chat = useGame((s) => s.progress.chat);
  const progress = useGame((s) => s.progress);
  const clearChat = useGame((s) => s.clearChat);
  const llm = useUI((s) => s.llmAvailable && s.backendOnline);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [chat.length, busy]);

  useEffect(() => {
    if (!compact) inputRef.current?.focus();
  }, [compact]);

  const send = async (msg: string) => {
    const m = msg.trim();
    if (!m || busy) return;
    setText('');
    setBusy(true);
    try {
      await askOrion(m);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(text);
  };

  const stage = stageFor(progress.chapter, progress.suspicion);
  const suggestions = suggestionsFor(currentKnowledge(), lang, stage);
  const accent = stage === 'revealed' ? 'text-blood' : stage === 'late' ? 'text-danger' : 'text-cyan';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <div className="flex items-center gap-2">
          <div className={`relative grid h-8 w-8 place-items-center rounded-full bg-black/60 ring-1 ring-current ${accent}`}>
            <Cpu size={16} />
            <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-ink" />
          </div>
          <div>
            <p className={`font-display text-sm tracking-[0.25em] ${accent}`}>{t('ai.title')}</p>
            <p className="text-[0.65rem] tracking-wider text-mute uppercase">{llm ? t('ai.status.online') : t('ai.status.scripted')}</p>
          </div>
        </div>
        <div className="flex gap-1">
          {onToggleSize && (
            <button className="btn btn-ghost !p-1.5" onClick={onToggleSize} aria-label={expanded ? t('ai.collapse') : t('ai.expand')}>
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          )}
          <button className="btn btn-ghost !p-1.5" onClick={clearChat} aria-label={t('ai.clear')} title={t('ai.clear')}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-live="polite">
        {chat.length === 0 && <p className="mt-6 text-center text-sm text-mute">{t('ai.empty')}</p>}
        {chat.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-snug ${
                m.role === 'user' ? 'bg-azure/25 text-blue-50 ring-1 ring-azure/40' : 'bg-black/50 text-cyan-50 ring-1 ring-cyan/20'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-cyan">
            <span className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </span>
            {t('ai.typing')}
          </div>
        )}
      </div>
      <div className="border-t border-line px-3 pt-2">
        <p className="label mb-1 !text-[0.6rem]">{t('ai.suggested')}</p>
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {suggestions.map((s) => (
            <button key={s} onClick={() => void send(s)} disabled={busy} className="shrink-0 rounded-full border border-cyan/30 bg-cyan/5 px-2.5 py-1 text-xs text-cyan-100 hover:bg-cyan/15 disabled:opacity-40">
              {s}
            </button>
          ))}
        </div>
      </div>
      <form onSubmit={onSubmit} className="flex gap-2 border-t border-line p-3">
        <input
          ref={inputRef}
          className="field !py-2 text-sm"
          placeholder={t('ai.placeholder')}
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Typing must not drive the game, but Escape/Tab still close the panel.
            if (e.key === 'Escape' || e.key === 'Tab') (e.target as HTMLInputElement).blur();
            else e.stopPropagation();
          }}
          aria-label={t('ai.placeholder')}
        />
        <button type="submit" className="btn btn-primary !px-3" disabled={busy || !text.trim()} aria-label={t('ai.send')}>
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
