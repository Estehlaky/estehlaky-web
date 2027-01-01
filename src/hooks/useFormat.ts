import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Locale-aware formatting. Arabic uses Western digits (nu-latn) so numbers in the
 * UI match what people type into code and phone fields; change the string below
 * to 'ar-EG' for Arabic-Indic digits.
 */
export function useFormat() {
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'en' ? 'en' : 'ar';

  return useMemo(() => {
    const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
    const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    const dateTimeFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
    const recordTimeFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' });
    const numFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    const relFmt = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

    return {
      number: (n: number) => numFmt.format(n),
      date: (iso: string) => dateFmt.format(new Date(iso)),
      dateTime: (iso: string) => dateTimeFmt.format(new Date(iso)),
      recordTime: (iso: string) => recordTimeFmt.format(new Date(iso)),
      relative: (iso: string) => {
        const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
        const abs = Math.abs(seconds);
        if (abs < 60) return relFmt.format(0, 'second');
        if (abs < 3600) return relFmt.format(Math.round(seconds / 60), 'minute');
        if (abs < 86400) return relFmt.format(Math.round(seconds / 3600), 'hour');
        return relFmt.format(Math.round(seconds / 86400), 'day');
      },
    };
  }, [lang]);
}
