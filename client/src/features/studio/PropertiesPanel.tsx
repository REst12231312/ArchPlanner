import type { ReactNode } from 'react';
import { Field } from '../../components/Field';
import { priceLabel, type Product } from '../catalog/model';
import type { StudioForm } from './design';

const ROTATIONS = [0, 45, 90, 135];

const SIZES = [
  ['length', 'Длина, м'],
  ['width', 'Ширина, м'],
  ['height', 'Высота, м'],
] as const;

export const PropertiesPanel = (props: {
  form: StudioForm;
  errors: Record<string, string>;
  product: Product | null;
  disabled: boolean;
  summary: ReactNode;
  onChange: (patch: Partial<StudioForm>) => void;
}) => {
  const { form, product, disabled, onChange } = props;
  const { floor } = form;
  const rotations =
    floor && !ROTATIONS.includes(floor.rotationDeg) ? [...ROTATIONS, floor.rotationDeg] : ROTATIONS;

  return (
    <aside aria-label="Параметры комнаты">
      <h2>Комната</h2>
      <Field
        label="Название комнаты"
        value={form.name}
        disabled={disabled}
        error={props.errors.name}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      {SIZES.map(([key, label]) => (
        <Field
          key={key}
          label={label}
          inputMode="decimal"
          value={form[key]}
          disabled={disabled}
          error={props.errors[key]}
          onChange={(e) => onChange({ [key]: e.target.value })}
        />
      ))}
      <div className="field">
        <label htmlFor="wall-color">Цвет стен</label>
        <input
          id="wall-color"
          type="color"
          value={form.wallColor}
          disabled={disabled}
          onChange={(e) => onChange({ wallColor: e.target.value })}
        />
      </div>

      <h2>Покрытие пола</h2>
      {!floor && <p className="hint">Выберите покрытие в каталоге слева.</p>}
      {floor && !product && <p role="status">Загрузка товара…</p>}
      {floor && product && (
        <>
          <p>
            <strong>{product.name}</strong>{' '}
            {!product.active && <span className="badge">В архиве</span>}
            <br />
            {priceLabel(product)}
            <br />
            {product.packAreaM2 && <>Упаковка: {product.packAreaM2} м² · </>}
            Запас: {product.defaultWastePercent} %
          </p>
          {!product.texture && <p className="hint">У товара нет текстуры: пол без рисунка.</p>}
          {product.texture && (
            <>
              <div className="field">
                <label htmlFor="rotation">Поворот рисунка</label>
                <select
                  id="rotation"
                  value={floor.rotationDeg}
                  disabled={disabled}
                  onChange={(e) =>
                    onChange({ floor: { ...floor, rotationDeg: Number(e.target.value) } })
                  }
                >
                  {rotations.map((deg) => (
                    <option key={deg} value={deg}>
                      {deg}°
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="scale">Масштаб рисунка: ×{floor.textureScale[0]}</label>
                <input
                  id="scale"
                  type="range"
                  min="0.25"
                  max="4"
                  step="0.05"
                  value={floor.textureScale[0]}
                  disabled={disabled}
                  onChange={(e) => {
                    const scale = Number(e.target.value);
                    onChange({ floor: { ...floor, textureScale: [scale, scale] } });
                  }}
                />
              </div>
              {!product.textureWidthM && (
                <p className="hint">
                  Физический размер текстуры не задан: масштаб приблизительный.
                </p>
              )}
            </>
          )}
        </>
      )}
      <h2>Расчёт</h2>
      {props.summary}
      <p className="hint">Визуализация ориентировочная.</p>
    </aside>
  );
};
