import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, NavLink, useLocation, useMatch } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Check, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useProperties, useProperty } from '@/features/properties/queries';
import { useRoleLabels } from '@/hooks/useRoleLabels';
import './property-switcher.css';

interface Props {
  onNavigate: () => void;
}

export function PropertySwitcher({ onNavigate }: Props) {
  const { t } = useTranslation();
  const first = useProperties();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const [selection, setSelection] = useState<{ id: string; page: number }>();
  const active = useMatch('/properties/:propertyId/*')?.params.propertyId;
  const onProperties = useMatch('/homes');
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const count = first.data?.items.length ?? 0;

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    const links = Array.from(root.current?.querySelectorAll<HTMLElement>('.property-options a, .property-options button:enabled') ?? []);
    const index = links.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Home') links[0]?.focus();
    else if (event.key === 'End') links.at(-1)?.focus();
    else if (event.key === 'ArrowUp') (links[index - 1] ?? links.at(-1))?.focus();
    else (links[index + 1] ?? links[0])?.focus();
  };

  // No properties yet, or the first page hasn't loaded. Keep the overview reachable.
  if (!count && !active) {
    return (
      <NavLink to="/homes" className="property-toggle" onClick={onNavigate}>
        <PropertyIcon />
        <span>{t('nav.properties')}</span>
      </NavLink>
    );
  }

  return (
    <div ref={root} className="property-switcher" onKeyDown={keys}>
      <button type="button" className="property-toggle" data-current={!!onProperties || !!active}
        ref={trigger} aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(value => !value)}>
        {active ? <ActiveProperty id={active} /> : (
          <>
            <PropertyIcon />
            <span>{t('nav.yourProperties')}</span>
            <bdi className="property-count" dir="ltr">{count}{first.data?.hasMore && '+'}</bdi>
          </>
        )}
        <ChevronDown size={17} className="property-chevron" aria-hidden />
      </button>
      {open && (
        <PropertyOptions
          id={panelId}
          active={active}
          initialPage={selection && selection.id === active ? selection.page : 1}
          onSelect={(id, page) => {
            setSelection(id ? { id, page } : undefined);
            setOpen(false);
            onNavigate();
          }}
        />
      )}
    </div>
  );
}

function PropertyIcon() {
  return <span className="property-icon"><Building2 size={18} aria-hidden /></span>;
}

// Shares the detail query with PropertyLayout, even for a deep link beyond page one.
function ActiveProperty({ id }: { id: string }) {
  const { t } = useTranslation();
  const property = useProperty(id);
  const name = property.isSuccess && property.data.name;
  return (
    <>
      {name ? <Avatar name={name} square /> : <PropertyIcon />}
      <span className="property-caption">
        {name && <small>{t('nav.properties')}</small>}
        <bdi dir="auto" className="truncate" title={name || undefined}>{name || t('nav.yourProperties')}</bdi>
      </span>
    </>
  );
}

interface OptionsProps {
  id: string;
  active: string | undefined;
  initialPage: number;
  onSelect: (id: string | null, page: number) => void;
}

function PropertyOptions({ id, active, initialPage, onSelect }: OptionsProps) {
  const { t } = useTranslation();
  const roles = useRoleLabels();
  const [page, setPage] = useState(initialPage);
  const properties = useProperties(page);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const current = panel.current?.querySelector<HTMLElement>('a[aria-current]');
    (current ?? panel.current?.querySelector('a'))?.focus({ preventScroll: true });
    current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const change = (next: number) => {
    if (list.current) list.current.scrollTop = 0;
    panel.current?.focus({ preventScroll: true });
    setPage(next);
  };

  return (
    <nav id={id} className="property-options" ref={panel} tabIndex={-1} aria-label={t('nav.yourProperties')}>
      <NavLink to="/homes" end className="property-option property-overview" onClick={() => onSelect(null, 1)}>
        <LayoutGrid size={17} aria-hidden />
        <span>{t('nav.allProperties')}</span>
        <Check size={16} className="property-check" aria-hidden />
      </NavLink>
      <div className="property-rows" ref={list} aria-busy={properties.isFetching}>
        {properties.isPending && <p role="status">{t('common.loading')}</p>}
        {properties.isError && (
          <button type="button" onClick={() => {
            // Retry unmounts its button. Keep Escape and arrow keys in the dropdown.
            panel.current?.focus({ preventScroll: true });
            void properties.refetch();
          }}>
            {t('common.retry')}
          </button>
        )}
        {!properties.isError && properties.data?.items.map(({ id: propertyId, name, myRole }) => (
          <Link
            key={propertyId}
            to={`/properties/${propertyId}/overview`}
            className="property-option"
            aria-current={propertyId === active ? 'location' : undefined}
            onClick={() => onSelect(propertyId, page)}
          >
            <Avatar name={name} square />
            <span className="property-caption">
              <bdi dir="auto" title={name}>{name}</bdi>
              <small>{roles[myRole]}</small>
            </span>
            <Check size={16} className="property-check" aria-hidden />
          </Link>
        ))}
      </div>
      {(page > 1 || properties.data?.hasMore) && (
        <div className="property-paging">
          <button type="button" disabled={page === 1} onClick={() => change(page - 1)}>
            <ChevronLeft size={15} className="flip" aria-hidden />{t('common.previous')}
          </button>
          <bdi aria-live="polite">{page}</bdi>
          <button type="button" disabled={!properties.data?.hasMore} onClick={() => change(page + 1)}>
            {t('common.next')}<ChevronRight size={15} className="flip" aria-hidden />
          </button>
        </div>
      )}
    </nav>
  );
}
