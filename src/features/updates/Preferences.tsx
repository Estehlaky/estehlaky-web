import { useState } from 'react';
import { notices, type Settings, type Limits, type Rule } from '@/api/updates';
import { Button } from '@/components/ui/Button';
import { CheckField, SelectField, TextField } from '@/components/ui/Fields';
import { useToast } from '@/components/ui/Toast';
import { useAction, type useScopes, useText } from './hooks';
import { validDays, validQuiet } from './helpers';
import { setSoundsEnabled, soundsEnabled } from './sounds';
import { Pending, Resource } from './Shared';

function Days({ limits }: { limits: Limits }) {
  const l = useText();
  return (
    <div className="up-grid">
      <TextField
        label={l('Low balance · days', 'رصيد منخفض · أيام')}
        name="warning"
        type="number"
        min={2}
        max={90}
        defaultValue={limits.warningDays ?? ''}
      />
      <TextField
        label={l('Critical balance · days', 'رصيد حرج · أيام')}
        name="critical"
        type="number"
        min={1}
        max={89}
        defaultValue={limits.criticalDays ?? ''}
      />
    </div>
  );
}
function value(f: FormData, key: string) {
  return f.get(key) ? Number(f.get(key)) : null;
}

export function Preferences({ settings, scopes, select }: {
  settings: Settings; scopes: ReturnType<typeof useScopes>; select: (id?: string) => void;
}) {
  // A background refresh must not remount the uncontrolled form over newer edits.
  const [editBase, setEditBase] = useState<Settings>();
  const s = editBase ?? settings;
  const l = useText();
  const toast = useToast();
  const action = useAction();
  const id = scopes.data?.selected?.id ?? '';
  const rule = scopes.data?.rules.find((r) => r.resourceId === id);
  const fields = {
    predictions: l('Predictions and budgets', 'التوقعات والميزانيات'),
    property: l('Property activity', 'نشاط العقار'),
    security: l('Account security', 'أمان الحساب'),
    announcements: l('Announcements', 'الإعلانات'),
    push: l('Push on registered mobile devices', 'الإشعارات على الهواتف المسجلة'),
  };
  const success = l('Preferences saved', 'تم حفظ التفضيلات');
  const dayError = l(
    'Enter both thresholds. Critical days must be lower than warning days.',
    'أدخل الحدين بحيث تكون الأيام الحرجة أقل من أيام التحذير.',
  );
  return (
    <>
      <section className="panel">
        <CheckField
          label={l('Message and notification sounds', 'أصوات الرسائل والإشعارات')}
          hint={l('Applies immediately in this browser.', 'يسري التغيير فورًا في هذا المتصفح.')}
          defaultChecked={soundsEnabled()}
          onChange={event => setSoundsEnabled(event.target.checked)}
        />
      </section>
      <form
        className="panel up-form"
        key={JSON.stringify(s)}
        onChange={() => setEditBase({ ...s })}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const warningDays = value(f, 'warning'),
            criticalDays = value(f, 'critical'),
            quietStart = value(f, 'start'),
            quietEnd = value(f, 'end');
          if (!warningDays || !criticalDays || !validDays(warningDays, criticalDays)) return toast.error(dayError);
          if (!validQuiet(quietStart, quietEnd))
            return toast.error(
              l('Choose two different hours or leave both blank.', 'اختر ساعتين مختلفتين أو اترك الحقلين فارغين.'),
            );
          action.mutate({
            run: () =>
              notices.save({
                predictions: f.has('predictions'),
                property: f.has('property'),
                announcements: f.has('announcements'),
                security: f.has('security'),
                push: f.has('push'),
                summary: String(f.get('summary')),
                quietStart,
                quietEnd,
                warningDays,
                criticalDays,
              }),
            keys: ['notice-settings'],
            // A change during the save has its own snapshot. Only release the submitted one.
            done: () => setEditBase((current) => (current === editBase ? undefined : current)),
            success,
          });
        }}
      >
        <h2>{l('Delivery and categories', 'التوصيل والفئات')}</h2>
        <div className="up-grid">
          {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
            <CheckField key={k} name={k} label={fields[k]} defaultChecked={s[k]} />
          ))}
        </div>
        <SelectField name="summary" label={l('Inbox summary', 'ملخص الإشعارات')} defaultValue={s.summary}>
          <option value="Off">{l('Off', 'متوقف')}</option>
          <option value="Daily">{l('Daily', 'يومي')}</option>
          <option value="Weekly">{l('Weekly', 'أسبوعي')}</option>
        </SelectField>
        <Days limits={s} />
        <p className="muted">
          {l(
            'Quiet hours delay live and mobile alerts except critical messages. Leave both hours blank to disable.',
            'ساعات الهدوء تؤجل الإشعارات الفورية عدا الحرجة. اترك الحقلين فارغين لإلغائها.',
          )}
        </p>
        <div className="up-grid">
          <TextField
            type="number"
            min={0}
            max={23}
            name="start"
            label={l('Start hour · UTC', 'ساعة البدء · UTC')}
            defaultValue={s.quietStart ?? ''}
          />
          <TextField
            type="number"
            min={0}
            max={23}
            name="end"
            label={l('End hour · UTC', 'ساعة الانتهاء · UTC')}
            defaultValue={s.quietEnd ?? ''}
          />
        </div>
        <Button type="submit" loading={action.isPending}>
          {l('Save preferences', 'حفظ التفضيلات')}
        </Button>
      </form>
      {!scopes.data || scopes.isError ? (
        <>
          <Pending query={scopes} />
          {scopes.isError && <Button variant="secondary" onClick={() => select()}>{l('Reset selection', 'إعادة التحديد')}</Button>}
        </>
      ) : (
        id && (
          <section className="panel up-form">
            <h2>{l('Property and meter overrides', 'تخصيص العقار والعداد')}</h2>
            <Resource data={scopes.data} id={id} choose={select} />
            <form
              key={id + JSON.stringify(rule)}
              className="up-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const body: Rule = {
                  muted: f.has('muted'),
                  budget: value(f, 'budget'),
                  warningDays: value(f, 'warning'),
                  criticalDays: value(f, 'critical'),
                };
                if (!validDays(body.warningDays, body.criticalDays)) return toast.error(dayError);
                action.mutate({ run: () => notices.rule(id, body), keys: ['notice-scopes'], success });
              }}
            >
              <CheckField
                name="muted"
                label={l('Mute this property or meter', 'كتم إشعارات العقار أو العداد')}
                defaultChecked={rule?.muted}
              />
              <Days limits={rule ?? { warningDays: null, criticalDays: null }} />
              <TextField
                name="budget"
                type="number"
                min="0.01"
                step="0.01"
                max="1000000000"
                label={l('Per-meter billing cycle limit · EGP', 'حد دورة الفوترة لكل عداد · جنيه')}
                defaultValue={rule?.budget ?? ''}
                hint={l(
                  'Leave fields blank to inherit defaults. Combined monthly budgets are in Planning.',
                  'اترك الحقول فارغة لاستخدام الإعدادات الافتراضية. الميزانية الشهرية المجمعة في التخطيط.',
                )}
              />
              <div className="row">
                <Button type="submit" loading={action.isPending}>
                  {l('Save rule', 'حفظ القاعدة')}
                </Button>
                <Button
                  variant="secondary"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ run: () => notices.reset(id), keys: ['notice-scopes'], success })}
                >
                  {l('Reset', 'إعادة الضبط')}
                </Button>
              </div>
            </form>
          </section>
        )
      )}
    </>
  );
}
