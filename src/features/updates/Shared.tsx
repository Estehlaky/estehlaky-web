import { useTranslation } from 'react-i18next';
import type { Scopes } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Fields';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { errorMessage } from '@/lib/errorMessage';
import { useText } from './hooks';

export function Pending({ query }: { query: { error: unknown; refetch: () => unknown } }) {
  const { t } = useTranslation();
  return query.error ? (
    <ErrorState message={errorMessage(query.error, t)} onRetry={() => void query.refetch()} />
  ) : (
    <ListSkeleton />
  );
}
export function Resource({ data, id, choose }: { data: Scopes; id: string; choose: (id: string) => void }) {
  const l = useText();
  return (
    <SelectField
      label={l('Property or meter', 'العقار أو العداد')}
      value={id}
      onChange={(e) => choose(e.target.value)}
    >
      {data.properties.map((p) => (
        <optgroup label={p.name} key={p.id}>
          <option value={p.id}>
            {p.name} · {l('All meters', 'كل العدادات')}
          </option>
          {data.meters
            .filter((m) => m.propertyId === p.id)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {p.name} / {m.label}
              </option>
            ))}
        </optgroup>
      ))}
    </SelectField>
  );
}
export function Pager({ page, set, more }: { page: number; set: (p: number) => void; more: boolean }) {
  const l = useText();
  if (page === 1 && !more) return null;
  return (
    <div className="row">
      <Button variant="secondary" disabled={page === 1} onClick={() => set(page - 1)}>
        {l('Previous', 'السابق')}
      </Button>
      <span>{page}</span>
      <Button variant="secondary" disabled={!more} onClick={() => set(page + 1)}>
        {l('Next', 'التالي')}
      </Button>
    </div>
  );
}
