import { create } from 'zustand';

export type Screen = 'loading' | 'auth' | 'character' | 'dashboard' | 'intro' | 'game' | 'world3d' | 'ending';
export type Panel = null | 'missions' | 'inventory' | 'ai' | 'achievements' | 'settings' | 'store';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'bad' | 'xp' | 'ach';
}

interface ConfirmRequest {
  message: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface UIState {
  screen: Screen;
  panel: Panel;
  toasts: Toast[];
  confirm: ConfirmRequest | null;
  backendOnline: boolean;
  llmAvailable: boolean;
  go: (s: Screen) => void;
  openPanel: (p: Panel) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dismissToast: (id: number) => void;
  ask: (req: ConfirmRequest) => void;
  closeConfirm: () => void;
  setBackendOnline: (v: boolean) => void;
  setLlm: (v: boolean) => void;
}

let toastId = 1;

export const useUI = create<UIState>((set, get) => ({
  screen: 'loading',
  panel: null,
  toasts: [],
  confirm: null,
  backendOnline: false,
  llmAvailable: false,
  go: (screen) => set({ screen, panel: null }),
  openPanel: (panel) => set({ panel }),
  toast: (text, tone = 'info') => {
    const id = toastId++;
    set({ toasts: [...get().toasts.slice(-4), { id, text, tone }] });
    setTimeout(() => get().dismissToast(id), 3800);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  ask: (confirm) => set({ confirm }),
  closeConfirm: () => set({ confirm: null }),
  setBackendOnline: (backendOnline) => set({ backendOnline }),
  setLlm: (llmAvailable) => set({ llmAvailable }),
}));

export const toast = (text: string, tone?: Toast['tone']) => useUI.getState().toast(text, tone);
