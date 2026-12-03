import sharp from 'sharp';
import { AppError } from '../../shared/errors.js';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MAX_PIXELS = 40_000_000;
const FORMATS = new Set(['jpeg', 'png', 'webp']);

const invalid = () =>
  new AppError(422, 'INVALID_IMAGE', 'Нужно изображение JPEG, PNG или WebP до 40 мегапикселей');

/**
 * Тип проверяется по содержимому, а не по заголовку. Файл всегда перекодируется:
 * метаданные (в том числе геометки) и посторонние данные не сохраняются.
 */
export const processImage = async (input: Buffer) => {
  try {
    const source = sharp(input, { limitInputPixels: MAX_PIXELS });
    const { format } = await source.metadata();
    if (!format || !FORMATS.has(format)) throw invalid();
    const resize = (size: number) =>
      source
        .clone()
        .rotate()
        .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
    const [full, thumb] = await Promise.all([resize(2048), resize(320)]);
    return { full, thumb };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw invalid();
  }
};
