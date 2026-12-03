import { useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { ApiError, errorMessage } from '../services/api';
import { fieldErrors } from '../shared/forms';

/** Общие состояния формы: проверка, отправка, ошибки полей и сервера. */
export const useForm = <S extends z.ZodType>(
  schema: S,
  submit: (data: z.output<S>) => Promise<void>,
) => {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const parsed = schema.safeParse(Object.fromEntries(new FormData(form)));
    setFailure('');
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await submit(parsed.data);
      form.reset();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fields);
      setFailure(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return { errors, failure, pending, onSubmit };
};
