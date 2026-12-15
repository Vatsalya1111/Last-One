import { useEffect, useState } from 'react';
import { sfx } from '../services/audio';

/** First seconds of the story: eyes that open, close again, and slowly come into focus. */
export function WakeUp() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const ids = [300, 1500, 2700, 3900].map((ms) => setTimeout(() => sfx('heartbeat'), ms));
    ids.push(setTimeout(() => setOver(true), 5600));
    return () => ids.forEach(clearTimeout);
  }, []);
  if (over) return null;
  return (
    <div className="wake pointer-events-none absolute inset-0 z-30" aria-hidden>
      <div className="wake-focus absolute inset-0" />
      <div className="wake-lid absolute inset-x-[-20%] top-0 h-[62%] origin-top rounded-b-[50%] bg-black" />
      <div className="wake-lid absolute inset-x-[-20%] bottom-0 h-[62%] origin-bottom rounded-t-[50%] bg-black" />
    </div>
  );
}
