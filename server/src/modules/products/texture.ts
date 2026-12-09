import sharp from 'sharp';

/** Простая «доска» из пяти планок: заменяется настоящей текстурой товара. */
export const plankTexture = (color: string) => {
  const planks = Array.from({ length: 5 }, (_, i) => {
    const y = i * 96;
    const joint = 90 + ((i * 197) % 460);
    return `<rect y="${y}" width="640" height="96" fill="${color}" />
      <rect y="${y}" width="640" height="96" fill="${i % 2 ? '#000' : '#fff'}" opacity="0.07" />
      <rect y="${y}" width="640" height="2" fill="#000" opacity="0.35" />
      <rect x="${joint}" y="${y}" width="2" height="96" fill="#000" opacity="0.35" />`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">${planks}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};
