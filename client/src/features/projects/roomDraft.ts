import { t } from '../../i18n';
import { parseDimension, roomSchema } from '../../shared/room';

export interface RoomDraft {
  name: string;
  length: string;
  width: string;
  height: string;
}

export const checkDraft = (draft: RoomDraft) => {
  const size = roomSchema.safeParse({
    length: parseDimension(draft.length),
    width: parseDimension(draft.width),
    height: parseDimension(draft.height),
  });
  const errors: Record<string, string> = Object.fromEntries(
    size.success ? [] : size.error.issues.map((i) => [String(i.path[0]), i.message]),
  );
  const name = draft.name.trim();
  if (name.length < 2) errors.name = t('Минимум 2 символа');
  if (!size.success || errors.name) return { ok: false as const, errors };
  const { length, width, height } = size.data;
  return { ok: true as const, body: { name, lengthM: length, widthM: width, heightM: height } };
};
