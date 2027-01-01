import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { MemberDto } from '@/api/types';
import { request } from '@/api/client';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { BellOff } from 'lucide-react';
import { TextField } from '@/components/ui/Fields';
import { Dialog } from '@/components/ui/Dialog';
import { useAction, useText } from '../updates/hooks';
import { Pending } from '../updates/Shared';
import { usePropertyContext } from './propertyContext';
import { root, useAccess, general } from './chat';

interface Row {
  action: string;
  effective: boolean;
  editable: boolean;
  rule: { allow: boolean; until: string | null } | null;
}
const labels: Record<string, [string, string]> = {
  ManagePermissions: ['Manage permissions', 'إدارة الصلاحيات'],
  ReadChat: ['Read messages', 'قراءة الرسائل'],
  SendFiles: ['Send attachments', 'إرسال المرفقات'],
  React: ['React to messages', 'التفاعل مع الرسائل'],
  SendChat: ['Send messages', 'إرسال الرسائل'],
  EditOwn: ['Edit own messages', 'تعديل رسائله'],
  DeleteOwn: ['Delete own messages', 'حذف رسائله'],
  DeleteOthers: ['Delete others’ messages', 'حذف رسائل الآخرين'],
  PinMessages: ['Pin messages', 'تثبيت الرسائل'],
  MuteMembers: ['Mute members', 'كتم الأعضاء'],
  Muted: ['Mute this member', 'كتم هذا العضو'],
  RenameProperty: ['Rename property', 'تغيير اسم العقار'],
  ManageMeters: ['Manage meters and appliances', 'إدارة العدادات والأجهزة'],
  AddRecord: ['Add readings and recharges', 'إضافة القراءات والشحن'],
  EditRecord: ['Edit or delete all records', 'تعديل أو حذف كل السجلات'],
  InviteTenantOrViewer: ['Manage tenant and viewer invitations', 'إدارة دعوات المستأجرين والمشاهدين'],
  ManageBudget: ['Manage personal budgets', 'إدارة الميزانية الشخصية'],
  ViewRecommendations: ['View recommendations', 'عرض التوصيات'],
  CreateRoom: ['Create rooms', 'إنشاء الغرف'],
};
export function Permissions({ member, close }: { member: MemberDto; close: () => void }) {
  const { property } = usePropertyContext();
  const access = useAccess(property.id);
  const [until, setUntil] = useState<string | null>(null);
  const [invalidTime, setInvalidTime] = useState(false);
  const [room, setRoom] = useState('');
  const l = useText();
  const save = useAction();
  const url = root(property.id) + '/members/' + member.userId;
  const q = useQuery({
    queryKey: ['chat', property.id, 'permissions', member.userId, room],
    queryFn: () => request<Row[]>(url + (room ? '?room=' + room : '')),
    retry: false,
    refetchInterval: 30000,
  });
  function apply(action: string, choice: string, minutes: number | null) {
    save.mutate({
      run: () => request(url, {
        method: 'PUT',
        body: { action, effect: minutes ? 'Allow' : choice, room: room || null, minutes },
      }),
      keys: ['chat'],
      success: l('Permissions saved', 'حُفظت الصلاحيات'),
    });
  }

  return (
    <Dialog
      open
      onClose={close}
      title={member.name}
      description={l(
        'Changes save immediately. Inherit restores the room or role default.',
        'تُحفظ التغييرات فوراً. الوراثة تعيد إعدادات الغرفة أو الدور.',
      )}
    >
      <div className="stack-lg">
        <select
          className="input select"
          aria-label={l('Scope', 'النطاق')}
          value={room}
          onChange={(e) => setRoom(e.target.value)}
        >
          <option value="">{l('Entire property', 'العقار بالكامل')}</option>
          {access.data?.rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id === general ? l('General', 'عام') : r.name}
            </option>
          ))}
        </select>
        {!q.isSuccess ? (
          <Pending query={q} />
        ) : (
          q.data.map(({ action, rule, editable, effective }) => {
            const mute = action === 'Muted';
            const value = !rule ? 'Inherit' : mute && rule.until ? 'active' : rule.allow ? 'Allow' : 'Deny';
            return (
              <label className="row" key={action} style={{ justifyContent: 'space-between' }}>
                <span>
                  {l(...labels[action]!)}
                  <br />
                  <small className="muted">
                    {effective ? l('Yes', 'نعم') : l('No', 'لا')}{' '}
                    {rule?.until && new Date(rule.until).toLocaleString()}
                  </small>
                </span>
                <select
                  style={{ width: '48%' }}
                  className="input select"
                  disabled={!editable || save.isPending}
                  value={value}
                  onChange={(e) => {
                    const choice = e.target.value;
                    if (choice === 'custom') {
                      setInvalidTime(false);
                      setUntil('');
                    } else {
                      apply(action, choice, Number(choice) || null);
                    }
                  }}
                >
                  <option value="Inherit">{mute ? l('Clear mute', 'إلغاء الكتم') : l('Inherit', 'وراثة')}</option>
                  {mute ? (
                    <>
                      {value === 'active' && (
                        <option disabled value="active">
                          {l('Timed mute', 'كتم مؤقت')}
                        </option>
                      )}
                      {[5, 60, 1440, 10080].map((v, i) => (
                        <option key={v} value={v}>
                          {
                            [
                              l('5 minutes', '٥ دقائق'),
                              l('1 hour', 'ساعة'),
                              l('1 day', 'يوم'),
                              l('1 week', 'أسبوع'),
                            ][i]
                          }
                        </option>
                      ))}
                      <option value="custom">{l('Until a date…', 'حتى تاريخ…')}</option>
                      <option value="Allow">{l('Indefinitely', 'دائم')}</option>
                    </>
                  ) : (
                    <>
                      <option value="Allow">{l('Allow', 'سماح')}</option>
                      <option value="Deny">{l('Deny', 'منع')}</option>
                    </>
                  )}
                </select>
              </label>
            );
          })
        )}
      </div>
      <ConfirmDialog
        open={until !== null}
        title={l('Mute member', 'كتم العضو')}
        description={l('Choose when this member can send messages again.', 'اختر متى يمكن لهذا العضو إرسال الرسائل مجدداً.')}
        icon={BellOff}
        confirmLabel={l('Mute', 'كتم')}
        onClose={() => setUntil(null)}
        onConfirm={() => {
          const minutes = Math.ceil((Date.parse(until ?? '') - Date.now()) / 60000);
          if (!Number.isFinite(minutes) || minutes < 1 || minutes > 525600) {
            setInvalidTime(true);
            return;
          }
          setUntil(null);
          apply('Muted', 'Allow', minutes);
        }}
      >
        <TextField
          type="datetime-local"
          label={l('Mute until (local time)', 'كتم حتى (التوقيت المحلي)')}
          value={until ?? ''}
          onChange={(e) => {
            setInvalidTime(false);
            setUntil(e.target.value);
          }}
          error={invalidTime ? l('Choose a time within the next year.', 'اختر وقتاً خلال السنة القادمة.') : undefined}
        />
      </ConfirmDialog>
    </Dialog>
  );
}
