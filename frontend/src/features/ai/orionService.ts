/**
 * ORION conversation service. Tries the backend LLM endpoint first (keys stay
 * on the server); falls back to the scripted brain whenever the backend is
 * offline, has no credentials, is rate limited or fails validation.
 */
import { api } from '../../services/api';
import { useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { useUI } from '../../store/uiStore';
import { useRuntime } from '../../game/engine/runtimeStore';
import { SCENARIOS } from '../../game/disasters/registry';
import { CHAPTER_MAP } from '../story/chapters';
import { ITEMS } from '../inventory/items';
import { orionReply } from './orionBrain';
import { speak } from '../../services/voice';
import { sfx } from '../../services/audio';

let turn = 0;

export function currentKnowledge() {
  const rt = useRuntime.getState();
  if (rt.scenario) return rt.scenario.orion;
  const ch = CHAPTER_MAP[useGame.getState().progress.chapter];
  return ch.scenario ? SCENARIOS[ch.scenario].orion : null;
}

export async function askOrion(message: string): Promise<{ text: string; source: 'llm' | 'scripted' }> {
  const game = useGame.getState();
  const lang = useSettings.getState().language;
  const rt = useRuntime.getState();
  const p = game.progress;
  const history = p.chat.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  game.addChat({ role: 'user', content: message, ts: Date.now() });
  game.bump('questions');
  turn++;

  let text: string | null = null;
  let source: 'llm' | 'scripted' = 'scripted';

  const ui = useUI.getState();
  if (ui.backendOnline && ui.llmAvailable) {
    try {
      const r = await api<{ reply: string | null; source: string }>('/api/ai/chat', {
        method: 'POST',
        timeoutMs: 30000,
        body: {
          message,
          language: lang,
          history,
          context: {
            chapter: p.chapter,
            scenario: rt.scenario?.id ?? null,
            phase: rt.phase,
            mission: CHAPTER_MAP[p.chapter].mission.en,
            health: p.health,
            energy: p.energy,
            hydration: p.hydration,
            inventory: Object.keys(p.inventory).map((id) => ITEMS[id as keyof typeof ITEMS]?.name.en ?? id),
            recent_decisions: p.decisions.slice(-5).map((d) => `${d.decisionId}:${d.optionId}`),
            discoveries: p.discoveries,
            suspicion: p.suspicion,
            revealed: p.chapter === 'ending' || p.chapter === 'complete',
            hazard_level: Math.round(rt.hazard),
          },
        },
      });
      if (r.reply) {
        text = r.reply;
        source = 'llm';
      }
    } catch {
      /* fall through to scripted */
    }
  }

  // The scripted brain also computes the suspicion effect of the question,
  // so the trust mechanic works identically in both modes.
  const scripted = orionReply(message, {
    lang,
    progress: useGame.getState().progress,
    knowledge: currentKnowledge(),
    hazard: rt.hazard,
    hazardActive: rt.hazardActive,
    turn,
  });
  if (!text) {
    // Small "thinking" delay so the typing indicator reads naturally.
    await new Promise((r) => setTimeout(r, 500 + Math.min(900, scripted.text.length * 8)));
    text = scripted.text;
  }
  if (scripted.suspicion) useGame.getState().applyEffects({ suspicion: scripted.suspicion, trust: -Math.ceil(scripted.suspicion / 2) }, { silent: true });

  useGame.getState().addChat({ role: 'orion', content: text, ts: Date.now() });
  sfx('orion');
  speak(text);
  return { text, source };
}
