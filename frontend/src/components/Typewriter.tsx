import { useEffect, useState } from 'react';
import { sfx } from '../services/audio';

/** Reveals text character by character; click/keypress elsewhere can call onDone early. */
export default function Typewriter({ text, speed = 32, onDone, className = '' }: { text: string; speed?: number; onDone?: () => void; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
  }, [text]);
  useEffect(() => {
    if (n >= text.length) {
      onDone?.();
      return;
    }
    const id = setTimeout(() => {
      setN((x) => x + 1);
      if (n % 3 === 0 && text[n] !== ' ') sfx('type');
    }, speed);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, text, speed]);
  return (
    <p className={`${className} ${n < text.length ? 'caret' : ''}`} aria-label={text}>
      {text.slice(0, n)}
    </p>
  );
}
