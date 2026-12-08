import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { ConfirmDialog, Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { useToast } from '../../components/toast';
import { useForm } from '../../components/useForm';
import { t } from '../../i18n';
import { api, errorMessage } from '../../services/api';
import { name } from '../../shared/forms';
import type { Project } from './model';

const renameSchema = z.object({ name });

const RenameDialog = (props: { project: Project; onDone: () => void; onClose: () => void }) => {
  const notify = useToast();
  const form = useForm(renameSchema, async (data) => {
    await api(`/projects/${props.project.id}`, {
      method: 'PATCH',
      body: { ...data, version: props.project.version },
    });
    notify(t('Проект переименован'));
    props.onDone();
  });
  return (
    <Dialog label={t('Переименовать проект')} onClose={props.onClose}>
      <form onSubmit={form.onSubmit} noValidate>
        <h2>{t('Переименовать проект')}</h2>
        {form.failure && (
          <p className="alert" role="alert">
            {form.failure}
          </p>
        )}
        <Field
          label={t('Новое название')}
          name="name"
          defaultValue={props.project.name}
          error={form.errors.name}
        />
        <button className="primary" type="submit" disabled={form.pending}>
          {t('Сохранить')}
        </button>
      </form>
    </Dialog>
  );
};

/** Переименование, копия и архив — общие для сетки и таблицы. */
export const useProjectActions = (reload: () => void) => {
  const notify = useToast();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [archiving, setArchiving] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notify(errorMessage(error), 'error');
      reload();
    } finally {
      setBusy(false);
    }
  };

  const setArchived = (project: Project, archived: boolean) =>
    run(async () => {
      await api(`/projects/${project.id}`, {
        method: 'PATCH',
        body: { version: project.version, archived },
      });
      setArchiving(null);
      notify(archived ? t('Проект перемещён в архив') : t('Проект восстановлен'));
      reload();
    });

  return {
    busy,
    rename: setRenaming,
    archive: setArchiving,
    restore: (project: Project) => void setArchived(project, false),
    duplicate: (project: Project) =>
      void run(async () => {
        const result = await api<{ project: Project }>(`/projects/${project.id}/duplicate`, {
          method: 'POST',
        });
        notify(t('Копия создана'));
        await navigate(`/projects/${result.project.id}`);
      }),
    dialogs: (
      <>
        {renaming && (
          <RenameDialog
            project={renaming}
            onClose={() => setRenaming(null)}
            onDone={() => {
              setRenaming(null);
              reload();
            }}
          />
        )}
        {archiving && (
          <ConfirmDialog
            title={t('Переместить проект в архив?')}
            text={t(
              '«{0}» исчезнет из списка. Сметы и предложения сохранятся, проект можно восстановить.',
              archiving.name,
            )}
            confirm={t('В архив')}
            busy={busy}
            onClose={() => setArchiving(null)}
            onConfirm={() => void setArchived(archiving, true)}
          />
        )}
      </>
    ),
  };
};

export type ProjectActions = ReturnType<typeof useProjectActions>;
