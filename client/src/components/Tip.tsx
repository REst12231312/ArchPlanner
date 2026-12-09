import { Lightbulb, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { t } from '../i18n';

const PREFIX = 'ap:tip:';

const seen = (id: string) => {
  try {
    return localStorage.getItem(PREFIX + id) === '1';
  } catch {
    return false;
  }
};

/** Забыть, какие подсказки уже закрыты. */
export const resetTips = () => {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  }
};

/** Короткая подсказка новому пользователю. Закрывается и больше не появляется. */
export const Tip = ({ id, children }: { id: string; children: ReactNode }) => {
  const [hidden, setHidden] = useState(() => seen(id));
  if (hidden) return null;
  return (
    <div className="tip" role="note" aria-label={t('Подсказка')}>
      <Lightbulb size={18} aria-hidden="true" />
      <p>{children}</p>
      <button
        type="button"
        aria-label={t('Закрыть подсказку')}
        onClick={() => {
          try {
            localStorage.setItem(PREFIX + id, '1');
          } catch {
            // Подсказка просто появится снова.
          }
          setHidden(true);
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
};
