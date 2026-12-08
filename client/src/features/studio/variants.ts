import type { StudioForm } from './design';

export const MAX_VARIANTS = 6;

const floorFor = (form: StudioForm, productId: string) => ({
  productId,
  textureScale: form.floor?.textureScale ?? ([1, 1] as [number, number]),
  rotationDeg: form.floor?.rotationDeg ?? 0,
});

/** Кладёт покрытие на пол и, пока есть место, запоминает его среди вариантов. */
export const applyCovering = (form: StudioForm, productId: string | null): StudioForm => {
  if (!productId) return { ...form, floor: null };
  const keep = form.variants.includes(productId) || form.variants.length >= MAX_VARIANTS;
  return {
    ...form,
    floor: floorFor(form, productId),
    variants: keep ? form.variants : [...form.variants, productId],
  };
};

/** Убирает вариант; если он лежал на полу, кладёт соседний. */
export const removeVariant = (form: StudioForm, productId: string): StudioForm => {
  const index = form.variants.indexOf(productId);
  const variants = form.variants.filter((id) => id !== productId);
  if (form.floor?.productId !== productId) return { ...form, variants };
  const neighbour = variants[Math.min(Math.max(index, 0), variants.length - 1)];
  return { ...form, variants, floor: neighbour ? floorFor(form, neighbour) : null };
};
