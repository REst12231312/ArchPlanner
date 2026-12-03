export const STATUSES = {
  draft: 'Черновик',
  estimated: 'Расчёт подготовлен',
  proposal_sent: 'Предложение отправлено',
  won: 'Успешно',
  lost: 'Закрыт/проигран',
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
