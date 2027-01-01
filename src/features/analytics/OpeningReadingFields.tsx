import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextField } from '@/components/ui/Fields';
import { usePropertyContext } from '@/features/properties/propertyContext';
import { toLocalInput } from '@/lib/dates';
import { parseOpening } from './opening';

export function useOpeningReading(unit: string, prepaid: boolean) {
  const { i18n } = useTranslation();
  const { property } = usePropertyContext();
  const ar = i18n.language.startsWith('ar');
  const [draft, setDraft] = useState({ mode: '', value: '', cash: '', date: '' });
  const mode = (prepaid ? 'credit-' : 'index-') + unit;
  const active = property.actions?.includes('AddRecord') && draft.mode === mode;
  const dual = unit.endsWith('AndEgp');
  const symbol = unit === 'Egp' ? (ar ? 'ج.م' : 'EGP') : unit.startsWith('Kilo') ? (ar ? 'ك.و.س' : 'kWh') : (ar ? 'م³' : 'm³');
  const result = active ? parseOpening(draft, dual) : undefined;
  const error = result === 'date'
    ? ar ? 'اختر وقت قراءة صحيحًا من سنة ٢٠٠٠ حتى الآن.' : 'Choose a reading time from 2000 through now.'
    : result === 'amount'
      ? ar ? 'أدخل كل الأرصدة من صفر إلى مليار بحد أقصى منزلتين عشريتين.' : 'Enter all values from zero to one billion with up to two decimal places.'
      : undefined;
  const fields = property.actions?.includes('AddRecord') && (
    <div className="stack">
      <label className="check">
        <input type="checkbox" checked={!!active}
          onChange={(e) => setDraft({ mode: e.target.checked ? mode : '', value: '', cash: '', date: '' })} />
        {prepaid ? (ar ? 'تسجيل رصيد افتتاحي' : 'Record opening balance')
          : (ar ? 'تسجيل أول قراءة للعداد' : 'Record opening index')}
        <span className="field-hint">{ar
          ? 'اختياري. سجّل ما يظهر على العداد لبدء حساب الاستهلاك مع القراءة التالية. أدخل صفرًا فقط إذا كانت القراءة صفرًا.'
          : 'Optional. Enter the meter display so usage can be calculated with the next reading. Only enter zero if the meter shows zero.'}</span>
      </label>
      {active && <>
        <div className="form-grid">
          <TextField inputMode="decimal" label={(prepaid ? (ar ? 'الرصيد' : 'Balance') : (ar ? 'قراءة العداد' : 'Index')) + ' (' + symbol + ')'}
            value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
          {dual && <TextField inputMode="decimal" label={ar ? 'الرصيد بالجنيه' : 'Balance (EGP)'}
            value={draft.cash} onChange={(e) => setDraft({ ...draft, cash: e.target.value })} />}
        </div>
        <TextField type="datetime-local" step={1} max={toLocalInput(new Date(), true)}
          label={ar ? 'وقت القراءة' : 'Time of reading'}
          hint={ar ? 'اتركه فارغًا للتسجيل وقت إنشاء العداد.' : 'Leave blank to record at creation time.'}
          value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
      </>}
    </div>
  );
  return { fields, error, reading: typeof result === 'object' ? result : undefined };
}
