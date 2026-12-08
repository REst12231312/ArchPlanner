/** Журнал в формате «одна JSON-строка на событие»: его читают любые системы мониторинга. */
export const log = (
  level: 'info' | 'error',
  event: string,
  fields: Record<string, unknown> = {},
) => {
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...fields });
  if (level === 'error') console.error(line);
  else console.log(line);
};

export const errorFields = (error: unknown) =>
  error instanceof Error ? { error: error.message, stack: error.stack } : { error: String(error) };
