import { useState } from 'react';
import { parseDimension, roomSchema, type RoomField, type RoomSize } from '../../shared/room';
import { FLOOR_MATERIALS, type FloorMaterial } from './materials';
import { RoomScene } from './RoomScene';

const FIELDS: { id: RoomField; label: string }[] = [
  { id: 'length', label: 'Длина, м' },
  { id: 'width', label: 'Ширина, м' },
  { id: 'height', label: 'Высота, м' },
];

const swatch = ({ base: [h, s, l] }: FloorMaterial) => `hsl(${h} ${s}% ${l}%)`;

const INITIAL: RoomSize = { length: 5, width: 4, height: 2.7 };

export const RoomStudioPoc = () => {
  const [draft, setDraft] = useState<Record<RoomField, string>>({
    length: '5',
    width: '4',
    height: '2,7',
  });
  const [room, setRoom] = useState(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<RoomField, string>>>({});
  const [material, setMaterial] = useState(FLOOR_MATERIALS[0]);

  const change = (field: RoomField, value: string) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    const result = roomSchema.safeParse({
      length: parseDimension(next.length),
      width: parseDimension(next.width),
      height: parseDimension(next.height),
    });
    if (result.success) {
      setRoom(result.data);
      setErrors({});
    } else {
      setErrors(Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message])));
    }
  };

  const area = (room.length * room.width).toLocaleString('ru-KZ', { maximumFractionDigits: 2 });

  return (
    <div className="studio">
      <header>
        <strong>ArchPlanner Sales</strong>
        <span>Room Studio — 3D proof-of-concept</span>
      </header>

      <aside aria-label="Покрытия">
        <h2>Покрытие пола</h2>
        {FLOOR_MATERIALS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="material"
            aria-pressed={item.id === material.id}
            onClick={() => setMaterial(item)}
          >
            <span style={{ background: swatch(item) }} />
            {item.name}
          </button>
        ))}
        <p className="hint">Демо-материалы. Визуализация ориентировочная.</p>
      </aside>

      <main>
        <RoomScene room={room} material={material} />
        <p className="controls">ЛКМ — поворот · колесо — масштаб · ПКМ — перемещение</p>
      </main>

      <aside aria-label="Параметры комнаты">
        <h2>Комната</h2>
        {FIELDS.map(({ id, label }) => (
          <label key={id}>
            {label}
            <input
              inputMode="decimal"
              value={draft[id]}
              aria-invalid={Boolean(errors[id])}
              aria-describedby={errors[id] ? `${id}-error` : undefined}
              onChange={(event) => change(id, event.target.value)}
            />
            {errors[id] && (
              <span id={`${id}-error`} className="error" role="alert">
                {errors[id]}
              </span>
            )}
          </label>
        ))}
        <p>
          Площадь пола: <strong>{area} м²</strong>
        </p>
        {Object.keys(errors).length > 0 && (
          <p className="hint">Сцена показывает последние корректные размеры.</p>
        )}
      </aside>
    </div>
  );
};
