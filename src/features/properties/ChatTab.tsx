import { isTransient } from '@/api/errors';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { checked, roomId } from '../chat/contracts';
import { Thread } from '../chat/Thread';
import { request } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { useAction, useText } from '../updates/hooks';
import { Pending } from '../updates/Shared';
import { usePropertyContext } from './propertyContext';
import { general, root, useAccess } from './chat';

export function ChatTab() {
  const { property } = usePropertyContext();
  return <Chat key={property.id} id={property.id} />;
}
function Chat({ id }: { id: string }) {
  const l = useText();
  const access = useAccess(id);
  const [params, setParams] = useSearchParams();
  const selected = params.get('room');
  const choose = (room: string) => setParams({ room });
  const [name, setName] = useState('');
  const create = useAction();
  if (!access.data || (access.isError && !isTransient(access.error))) return <Pending query={access} />;
  const { rooms, actions } = access.data;
  const room = rooms.find((r) => r.id === selected) ?? rooms[0];
  return (
    <div className="stack-lg">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {rooms.map((r) => (
          <Button
            key={r.id}
            aria-pressed={r.id === room?.id}
            variant={r.id === room?.id ? 'primary' : 'secondary'}
            onClick={() => choose(r.id)}
          >
            {r.id === general ? l('General', 'عام') : r.name}
            {r.unread > 0 && <span className="up-count">{r.unread}</span>}
          </Button>
        ))}
      </div>
      {actions.includes('CreateRoom') && (
        <details>
          <summary>{l('Create property room', 'إنشاء غرفة للعقار')}</summary>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate({
                run: async () => {
                  const created = await request(root(id) + '/rooms', {
                    method: 'POST',
                    body: { name },
                  });
                  choose(checked(roomId, created, true));
                },
                keys: ['chat'],
                done: () => setName(''),
              });
            }}
          >
            <input
              className="input"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={l('Room name', 'اسم الغرفة')}
              placeholder={l('Room name · visible to property members', 'اسم الغرفة · تظهر لأعضاء العقار')}
            />
            <Button type="submit" loading={create.isPending} disabled={!name.trim()}>
              {l('Create', 'إنشاء')}
            </Button>
          </form>
        </details>
      )}
      {room ? (
        <Thread key={room.id} propertyId={id} room={room.id} />
      ) : (
        <p>{l('No rooms available.', 'لا توجد غرف متاحة.')}</p>
      )}
    </div>
  );
}
