import { locale, t } from '../../i18n';
const meters = (value: number) =>
  t('{0} м', value.toLocaleString(locale, { maximumFractionDigits: 3 }));

/** План сверху: длина по горизонтали (ось X в 3D), ширина по вертикали (ось Z). */
export const FloorPlan = ({ length, width }: { length: number; width: number }) => {
  const largest = Math.max(length, width);
  const font = largest * 0.045;
  const gap = font * 1.6;
  const pad = font * 3.5;
  const area = (length * width).toLocaleString(locale, { maximumFractionDigits: 2 });
  const tick = font * 0.4;

  return (
    <svg
      className="plan"
      viewBox={`${-pad} ${-pad} ${length + pad * 2} ${width + pad * 2}`}
      role="img"
      aria-label={t(
        'План комнаты: длина {0}, ширина {1}, пол {2} м²',
        meters(length),
        meters(width),
        area,
      )}
      fontSize={font}
      textAnchor="middle"
    >
      <rect className="plan-floor" width={length} height={width} strokeWidth={largest * 0.015} />
      <g className="plan-dimension" strokeWidth={largest * 0.003}>
        <path
          d={`M0 ${-gap}H${length}M0 ${-gap - tick}v${tick * 2}M${length} ${-gap - tick}v${tick * 2}`}
        />
        <path
          d={`M${-gap} 0V${width}M${-gap - tick} 0h${tick * 2}M${-gap - tick} ${width}h${tick * 2}`}
        />
      </g>
      <text x={length / 2} y={-gap - font * 0.5}>
        {meters(length)}
      </text>
      <text transform={`translate(${-gap - font * 0.5} ${width / 2}) rotate(-90)`}>
        {meters(width)}
      </text>
      <text x={length / 2} y={width / 2}>
        {t('Пол')}
      </text>
      <text x={length / 2} y={width / 2 + font * 1.3}>
        {area} {t('м²')}
      </text>
    </svg>
  );
};
