/** Демонстрационные покрытия для proof-of-concept. Это не товары каталога. */
export interface FloorMaterial {
  id: string;
  name: string;
  base: [hue: number, saturation: number, lightness: number];
}

export const FLOOR_MATERIALS: [FloorMaterial, ...FloorMaterial[]] = [
  { id: 'oak', name: 'Дуб натуральный', base: [32, 42, 58] },
  { id: 'walnut', name: 'Орех тёмный', base: [22, 38, 32] },
  { id: 'ash', name: 'Ясень светлый', base: [38, 18, 74] },
];

/** Физический размер одного фрагмента текстуры: 1 доска в длину, 5 досок по 19,2 см в ширину. */
export const TEXTURE_TILE = { widthM: 1.28, heightM: 0.96 };
