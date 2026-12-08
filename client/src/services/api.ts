import { t } from '../i18n';
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

let csrfToken = '';
let onUnauthorized = () => {};

export const setCsrfToken = (value: string) => {
  csrfToken = value;
};

export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
}

/** Ошибки полей приходят списком; у других кодов details может быть объектом. */
const fieldsOf = (details: unknown): Record<string, string> =>
  Array.isArray(details)
    ? Object.fromEntries(
        (details as { path: string; message: string }[]).map((d) => [d.path, t(d.message)]),
      )
    : {};

export const api = async <T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT'; body?: unknown } = {},
): Promise<T> => {
  const { method = 'GET', body } = options;
  // Blob отправляется как есть (загрузка файла), остальное — как JSON.
  const contentType = body instanceof Blob ? body.type : 'application/json';
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined && { 'Content-Type': contentType }),
        ...(method !== 'GET' && csrfToken && { 'X-CSRF-Token': csrfToken }),
      },
      ...(body !== undefined && { body: body instanceof Blob ? body : JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', t('Нет связи с сервером. Проверьте подключение.'));
  }

  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as unknown;
  if (response.ok && data !== null) return data as T;

  const error = (data as ErrorBody | null)?.error;
  if (response.status === 401 && error?.code === 'UNAUTHORIZED') onUnauthorized();
  throw new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN',
    error?.message ?? t('Сервер недоступен. Повторите позже.'),
    fieldsOf(error?.details),
  );
};

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? t(error.message) : t('Что-то пошло не так');
