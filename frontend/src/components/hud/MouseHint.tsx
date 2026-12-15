import { useEffect, useState } from 'react';
import { Mouse } from 'lucide-react';
import { useWorld } from '../../game/world3d/state';
import { useT } from '../../locales/i18n';

/** A short reminder of how to look around, when the browser hasn't given the game the mouse. */
export function MouseHint() {
  const { t } = useT();
  const captured = useWorld((s) => s.captured);
  const [show, setShow] = useState(false);
  useEffect(() => {
    // The game takes the mouse by itself after a dialog; only speak up if that didn't happen.
    const ids = [setTimeout(() => setShow(true), 600), setTimeout(() => setShow(false), 7000)];
    return () => {
      ids.forEach(clearTimeout);
      setShow(false);
    };
  }, [captured]);
  if (captured || !show) return null;
  return (
    <p role="status" className="pointer-events-none absolute inset-x-0 top-[62%] z-20 mx-auto flex w-fit max-w-[90vw] items-center gap-2 bg-black/70 px-4 py-2 text-bone">
      <Mouse size={17} className="shrink-0 text-accent" /> {t('w3.mouseHint')}
    </p>
  );
}
