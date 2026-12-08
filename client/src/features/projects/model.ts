import { t } from '../../i18n';
export const STATUSES = {
  draft: t('Черновик'),
  estimated: t('Расчёт подготовлен'),
  proposal_sent: t('Предложение отправлено'),
  won: t('Успешно'),
  lost: t('Закрыт/проигран'),
} as const;

export type ProjectStatus = keyof typeof STATUSES;

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  version: number;
  customer: { id: string; name: string };
  owner: { userId: string; fullName: string };
  updatedAt: string;
  archivedAt: string | null;
}

export interface ProjectSummary {
  room: { lengthM: number; widthM: number; heightM: number; wallColor: string } | null;
  material: { name: string; textureUrl: string | null } | null;
  amountMinor: number | null;
  amountFrom: 'quote' | 'estimate' | null;
}

export type ProjectListItem = Project & { summary: ProjectSummary };

export interface Room {
  id: string;
  projectId: string;
  name: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  version: number;
}

export interface ProjectDetails {
  project: Project;
  rooms: Room[];
}
