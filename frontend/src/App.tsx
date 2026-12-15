import { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useUI } from './store/uiStore';
import { Toasts, ConfirmDialog } from './components/ui';
import { unlockAudio, setAmbient } from './services/audio';
import LoadingScreen from './pages/LoadingScreen';
import AuthScreen from './pages/AuthScreen';
import CharacterScreen from './pages/CharacterScreen';
import Dashboard from './pages/Dashboard';
import IntroCinematic from './pages/IntroCinematic';
import EndingScreen from './pages/EndingScreen';

// The game screen pulls in Phaser (~1 MB); load it only when needed.
const GameScreen = lazy(() => import('./pages/GameScreen'));
// Three.js and the physics engine are another ~3 MB.
const World3DScreen = lazy(() => import('./pages/World3DScreen'));

export default function App() {
  const screen = useUI((s) => s.screen);

  // Browsers block audio until a user gesture: unlock on the first one.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Menu ambience. Game, intro and ending screens set their own.
  useEffect(() => {
    if (screen === 'auth' || screen === 'character' || screen === 'dashboard') setAmbient('wind');
  }, [screen]);

  return (
    <div className="h-full w-full">
      <AnimatePresence mode="wait">
        <motion.div key={screen} className="h-full w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          {screen === 'loading' && <LoadingScreen />}
          {screen === 'auth' && <AuthScreen />}
          {screen === 'character' && <CharacterScreen />}
          {screen === 'dashboard' && <Dashboard />}
          {screen === 'intro' && <IntroCinematic />}
          {screen === 'game' && (
            <Suspense
              fallback={
                <div className="grid h-full place-items-center bg-ink">
                  <Loader2 className="animate-spin text-cyan" size={36} />
                </div>
              }
            >
              <GameScreen />
            </Suspense>
          )}
          {screen === 'world3d' && (
            <Suspense fallback={<div className="h-full bg-ink" />}>
              <World3DScreen />
            </Suspense>
          )}
          {screen === 'ending' && <EndingScreen />}
        </motion.div>
      </AnimatePresence>
      <Toasts />
      <ConfirmDialog />
    </div>
  );
}
