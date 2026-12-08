import { t } from '../../i18n';
import { Component, type ReactNode } from 'react';

/** Если 3D недоступно (например, нет WebGL), остальной редактор продолжает работать. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="alert" role="alert">
        {t('3D-сцену показать не удалось. Переключитесь на 2D-план.')}
      </p>
    );
  }
}
