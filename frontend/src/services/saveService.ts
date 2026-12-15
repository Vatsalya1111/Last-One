/**
 * Save & resume. Every change to the game store is written to localStorage
 * immediately (per user) and, for online accounts, pushed to the backend
 * (debounced). On login the newer of the local and cloud save wins.
 */
import { useGame, type Character, type ProgressState } from '../store/gameStore';
import { useAuth } from '../store/authStore';
import { useSettings, settingsSnapshot, type SettingsState } from '../store/settingsStore';
import { api } from './api';

interface SaveDoc {
  character: Character | null;
  progress: ProgressState | null;
  settings?: Partial<SettingsState>;
}

const localKey = (userKey: string) => `lastone.save.${userKey}`;

function readLocal(userKey: string): SaveDoc | null {
  try {
    const raw = localStorage.getItem(localKey(userKey));
    return raw ? (JSON.parse(raw) as SaveDoc) : null;
  } catch {
    return null;
  }
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let unsub: (() => void) | null = null;
let activeKey: string | null = null;

function writeLocal() {
  if (!activeKey) return;
  const g = useGame.getState();
  const doc: SaveDoc = {
    character: g.hasCharacter ? g.character : null,
    progress: g.progress,
    settings: settingsSnapshot(),
  };
  localStorage.setItem(localKey(activeKey), JSON.stringify(doc));
}

async function pushRemote() {
  const user = useAuth.getState().user;
  if (!user || user.mode !== 'online') return;
  const g = useGame.getState();
  try {
    await api('/api/progress', {
      method: 'PUT',
      body: {
        character: g.hasCharacter ? g.character : {},
        settings: settingsSnapshot(),
        state: { ...g.progress, chat: g.progress.chat.slice(-30) },
      },
    });
  } catch {
    /* offline — local save still holds the data; next change retries */
  }
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(pushRemote, 1500);
}

/** Load the user's save into the stores and start auto-saving. */
export async function attachSaves(userKey: string) {
  detachSaves();
  activeKey = userKey;
  let doc = readLocal(userKey);
  const user = useAuth.getState().user;
  if (user?.mode === 'online') {
    try {
      const remote = await api<{ exists: boolean; character: Character; state: ProgressState; settings: Partial<SettingsState> }>(
        '/api/progress',
      );
      if (remote.exists && (!doc?.progress || (remote.state?.updatedAt ?? 0) > (doc.progress.updatedAt ?? 0))) {
        doc = {
          character: remote.character?.name ? remote.character : doc?.character ?? null,
          progress: remote.state && Object.keys(remote.state).length ? remote.state : null,
          settings: remote.settings,
        };
      }
    } catch {
      /* use local copy */
    }
  }
  useGame.getState().load(doc?.character ?? null, doc?.progress ?? null);
  if (doc?.settings?.language) {
    const { language, masterVolume, musicVolume, sfxVolume, sfxOn, graphics, aiVoice, textSize, subtitles, world3d, mouseSpeed, invertY } = doc.settings;
    useSettings.getState().set(
      Object.fromEntries(
        Object.entries({ language, masterVolume, musicVolume, sfxVolume, sfxOn, graphics, aiVoice, textSize, subtitles, world3d, mouseSpeed, invertY }).filter(
          ([, v]) => v !== undefined,
        ),
      ),
    );
  }
  const onChange = () => {
    writeLocal();
    schedulePush();
  };
  const u1 = useGame.subscribe(onChange);
  const u2 = useSettings.subscribe(onChange);
  unsub = () => {
    u1();
    u2();
  };
}

export function detachSaves() {
  if (pushTimer) {
    clearTimeout(pushTimer);
    void pushRemote();
  }
  pushTimer = null;
  unsub?.();
  unsub = null;
  activeKey = null;
}

/** Flush pending writes immediately (before leaving a scene, logout). */
export async function flushSave() {
  writeLocal();
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  await pushRemote();
}

export async function resetRemote() {
  const user = useAuth.getState().user;
  if (user?.mode === 'online') {
    try {
      await api('/api/progress', { method: 'DELETE' });
    } catch {
      /* ignore */
    }
  }
}

export function logDecision(scenario: string, decisionId: string, optionId: string) {
  if (useAuth.getState().user?.mode !== 'online') return;
  void api('/api/progress/decision', { method: 'POST', body: { scenario, decision_id: decisionId, option_id: optionId } }).catch(
    () => undefined,
  );
}

export function logCompletion(scenario: string, score: number) {
  if (useAuth.getState().user?.mode !== 'online') return;
  void api('/api/progress/complete', { method: 'POST', body: { scenario, score } }).catch(() => undefined);
}
