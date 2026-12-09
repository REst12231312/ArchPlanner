export type ProjectsView = 'grid' | 'table';

const KEY = 'ap:projects-view';

export const getProjectsView = (): ProjectsView =>
  localStorage.getItem(KEY) === 'table' ? 'table' : 'grid';

export const setProjectsView = (view: ProjectsView) => localStorage.setItem(KEY, view);
