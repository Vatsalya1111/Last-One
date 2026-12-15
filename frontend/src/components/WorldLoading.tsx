import { useProgress } from '@react-three/drei';
import { useT } from '../locales/i18n';

export default function WorldLoading() {
  const { t } = useT();
  const progress = useProgress((s) => s.progress);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-ink">
      <div className="w-64">
        <p className="font-display text-xl text-bone">{t('w3.loading')}</p>
        <div className="mt-2 h-1 bg-white/10" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}
