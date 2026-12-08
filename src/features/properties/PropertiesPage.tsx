import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ChevronRight, Plus, Ticket, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { RoleBadge } from '@/components/ui/RoleBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFormat } from '@/hooks/useFormat';
import { errorMessage } from '@/lib/errorMessage';
import { CreatePropertyDialog, JoinPropertyDialog } from './dialogs';
import { useProperties } from './queries';

export function PropertiesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('nav.properties'));
  const fmt = useFormat();
  const properties = useProperties();
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  const join = (
    <Button variant="secondary" icon={<Ticket size={16} aria-hidden="true" />} onClick={() => setJoining(true)}>
      {t('properties.join.action')}
    </Button>
  );
  const create = (
    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => setCreating(true)}>
      {t('properties.create.action')}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t('nav.properties')}
        description={t('properties.subtitle')}
        actions={
          <>
            {join}
            {create}
          </>
        }
      />

      {properties.isPending ? (
        <ListSkeleton />
      ) : properties.isError ? (
        <ErrorState message={errorMessage(properties.error, t)} onRetry={() => void properties.refetch()} />
      ) : properties.data.length === 0 ? (
        <EmptyState
          icon={<Building2 size={26} />}
          title={t('properties.empty.title')}
          body={t('properties.empty.body')}
          actions={
            <>
              {create}
              {join}
            </>
          }
        />
      ) : (
        <ul className="panel panel-flush rows">
          {properties.data.map((p) => (
            <li key={p.id}>
              <Link to={`/properties/${p.id}`} className="row-item row-link">
                <Avatar name={p.name} size="lg" square />
                <div className="row-main">
                  <strong className="truncate">{p.name}</strong>
                  <span className="muted">{t('properties.createdOn', { date: fmt.date(p.createdAt) })}</span>
                </div>
                <span className="count">
                  <Users size={16} aria-hidden="true" />
                  <span>{p.memberCount}</span>
                  <span className="sr-only">{t('properties.members')}</span>
                </span>
                <RoleBadge role={p.myRole} />
                <ChevronRight size={18} className="flip row-chevron" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreatePropertyDialog open={creating} onClose={() => setCreating(false)} />
      <JoinPropertyDialog open={joining} onClose={() => setJoining(false)} />
    </>
  );
}
