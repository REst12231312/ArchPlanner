import { useId, type TextareaHTMLAttributes } from 'react';

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string | undefined;
};

export const TextArea = ({ label, error, ...area }: Props) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} aria-invalid={Boolean(error)} {...area} />
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
};
