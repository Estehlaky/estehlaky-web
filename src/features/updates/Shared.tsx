import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Dialog } from '@/components/ui/Dialog';
import { useDebounced } from '@/hooks/useDebounced';
import { notices, type Scopes, type ScopeResource } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Fields';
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
type ResourceProps = { data: Scopes; id: string; choose: (id: string) => void };

function useResourceLabel() {
  const l = useText();
  const labels = {
    Electricity: l('Electricity', 'كهرباء'), Water: l('Water', 'مياه'), Gas: l('Gas', 'غاز'),
    Property: l('All meters', 'كل العدادات'),
  };
  return (item: ScopeResource) => [item.propertyName, labels[item.utility], item.label].filter(Boolean).join(' · ');
}

export function Resource({ data, id, choose }: ResourceProps) {
  const l = useText();
  const label = useResourceLabel();
  const [open, setOpen] = useState(false);
  const title = l('Property or meter', 'العقار أو العداد');
  if (!data.hasMore) return (
    <SelectField label={title} value={id} onChange={e => choose(e.target.value)}>
      {data.items.map(item => <option key={item.id} value={item.id}>{label(item)}</option>)}
    </SelectField>
  );
  return (
    <div className="field">
      <span>{title}</span>
      <button type="button" className="scope-choice" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>{data.selected && label(data.selected)}</span>
        <Search size={17} aria-hidden />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <FindResource first={data} choose={value => { setOpen(false); choose(value); }} />
      </Dialog>
    </div>
  );
}

function FindResource({ first, choose }: { first: Scopes; choose: (id: string) => void }) {
  const l = useText();
  const label = useResourceLabel();
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const term = useDebounced(text.trim());
  const initial = !term && page === 1;
  const changing = term !== text.trim();
  const query = useQuery({
    queryKey: ['notice-scopes', 'search', term, page],
    queryFn: ({ signal }) => notices.scopes(undefined, term, page, signal),
    enabled: !initial && !changing,
    gcTime: 30_000,
  });
  const data = initial ? first : query.data;
  return (
    <div className="up-form">
      <TextField label={l('Search by property or meter name', 'ابحث باسم العقار أو العداد')}
        type="search" maxLength={100} value={text} onChange={e => { setPage(1); setText(e.target.value); }} />
      {changing ? <ListSkeleton rows={2} /> : !data ? <Pending query={query} /> : (
        <>
          <div className="scope-results" key={page + term}>
            {data.items.map(item => (
              <button key={item.id} type="button" className="scope-choice" onClick={() => choose(item.id)}
                aria-pressed={first.selected?.id === item.id}>{label(item)}</button>
            ))}
            {!data.items.length && <p role="status">{l('No matches', 'لا توجد نتائج')}</p>}
          </div>
          <Pager page={page} set={setPage} more={data.hasMore} />
        </>
      )}
    </div>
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
