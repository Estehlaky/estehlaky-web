import { useState, type FormEvent } from 'react';
import { BadgeCheck, BadgeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/errors';
import type { TariffDto } from '@/api/types';
import type { VolumeUtility } from '@/api/volume';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogActions } from '@/components/ui/Dialog';
import { TextAreaField } from '@/components/ui/Fields';
import { Alert } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/errorMessage';
import { useSetTariffVerification } from './queries';

const NOTE_MAX = 500;

export function VerifyTariffButton({ tariff, utility }: { tariff: TariffDto; utility?: VolumeUtility }) {
  const { t } = useTranslation();
  const toast = useToast();
  const verification = useSetTariffVerification(utility);
  const [target, setTarget] = useState<boolean | null>(null);
  const [note, setNote] = useState(tariff.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const openDialog = () => {
    setNote(tariff.note ?? '');
    setError(null);
    verification.reset();
    setTarget(!tariff.isVerified);
  };

  const closeDialog = () => {
    if (!verification.isPending) setTarget(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (target === null || verification.isPending) return;
    if (note.length > (utility ? 1000 : NOTE_MAX)) {
      setError(t(utility ? 'volume.noteMax' : 'validation.noteMax'));
      return;
    }
    setError(null);
    verification.mutate(
      { tariffId: tariff.id, input: { isVerified: target, note: note.trim() || null } },
      {
        onSuccess: () => {
          toast.success(target ? t('tariffs.verify.doneVerified') : t('tariffs.verify.doneUnverified'));
          setTarget(null);
        },
        onError: (err) => setError(err instanceof ApiError && err.status === 409 ? t('tariffs.verify.conflict') : errorMessage(err, t)),
      },
    );
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon={tariff.isVerified ? <BadgeX size={16} aria-hidden="true" /> : <BadgeCheck size={16} aria-hidden="true" />}
        onClick={openDialog}
      >
        {tariff.isVerified ? t('tariffs.verify.undo') : t('tariffs.verify.action')}
      </Button>
      <Dialog
        open={target !== null}
        onClose={closeDialog}
        title={target ? t('tariffs.verify.titleVerify') : t('tariffs.verify.titleUnverify')}
        description={target ? t('tariffs.verify.descriptionVerify') : t('tariffs.verify.descriptionUnverify')}
      >
        <form className="stack" noValidate onSubmit={submit}>
          {error && <Alert>{error}</Alert>}
          <TextAreaField label={t('tariffs.form.note')} hint={t('tariffs.verify.noteHint')} value={note} onChange={(e) => setNote(e.target.value)} disabled={verification.isPending} />
          <DialogActions>
            <Button variant="secondary" onClick={closeDialog} disabled={verification.isPending}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={verification.isPending}>
              {target ? t('tariffs.verify.confirmVerify') : t('tariffs.verify.confirmUnverify')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
