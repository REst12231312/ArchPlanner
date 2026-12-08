import { useId } from 'react';
import { roomShape } from './iso';
import type { ProjectSummary } from './model';

/** Схема комнаты в её пропорциях, с цветом стен и рисунком выбранного покрытия. */
export const RoomPreview = ({ summary }: { summary: ProjectSummary }) => {
  const id = `floor-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { room, material } = summary;
  if (!room) return <span className="preview-empty" aria-hidden="true" />;
  const shape = roomShape(room.lengthM, room.widthM, room.heightM);

  return (
    <svg className="room-preview" viewBox={shape.viewBox} aria-hidden="true" focusable="false">
      {material?.textureUrl && (
        <defs>
          <pattern
            id={id}
            patternUnits="userSpaceOnUse"
            width="1.28"
            height="0.96"
            patternTransform={shape.floorMatrix}
          >
            <image
              href={material.textureUrl}
              width="1.28"
              height="0.96"
              preserveAspectRatio="none"
            />
          </pattern>
        </defs>
      )}
      <polygon points={shape.left} fill={room.wallColor} />
      <polygon points={shape.left} fill="#0e1a24" opacity="0.1" />
      <polygon points={shape.back} fill={room.wallColor} />
      <polygon points={shape.back} fill="#0e1a24" opacity="0.04" />
      <polygon points={shape.floor} fill={material?.textureUrl ? `url(#${id})` : '#cfc8bc'} />
    </svg>
  );
};
