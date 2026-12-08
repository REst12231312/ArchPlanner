import { useEffect } from 'react';

interface Shortcuts {
  undo: (() => void) | undefined;
  redo: (() => void) | undefined;
  escape: (() => void) | undefined;
}

/** Ctrl/Cmd+Z, Ctrl+Y и Esc. В текстовых полях работает обычная отмена браузера. */
export const useShortcuts = ({ undo, redo, escape }: Shortcuts) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return escape?.();
      const target = event.target as HTMLElement;
      if (target.matches('textarea, input:not([type="range"]):not([type="color"])')) return;
      if (!event.ctrlKey && !event.metaKey) return;
      // event.code не зависит от раскладки: работает и в русской.
      const action =
        event.code === 'KeyZ'
          ? event.shiftKey
            ? redo
            : undo
          : event.code === 'KeyY'
            ? redo
            : null;
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, escape]);
};
