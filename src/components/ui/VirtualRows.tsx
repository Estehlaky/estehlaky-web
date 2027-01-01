import { useRef, useState, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from 'react-i18next';

type Props<T> = { items: T[]; render: (item: T) => ReactNode };

export function VirtualRows<T extends { id: string }>({ items, render }: Props<T>) {
  const { i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const short = items.length < 25;
  if (short || expanded) {
    return (
      <ul className="panel panel-flush rows">
        {items.map(item => <li key={item.id}>{render(item)}</li>)}
      </ul>
    );
  }
  return (
    <>
      <button type="button" className="link-btn" onClick={() => setExpanded(true)}>
        {i18n.language === 'ar' ? 'عرض جميع صفوف هذه الصفحة' : 'Show all rows on this page'}
      </button>
      <WindowedList items={items} render={render} />
    </>
  );
}

function WindowedList<T extends { id: string }>({ items, render }: Props<T>) {
  const container = useRef<HTMLDivElement>(null);
  const list = useVirtualizer({
    count: items.length,
    getScrollElement: () => container.current,
    estimateSize: () => 82,
    getItemKey: index => items[index].id,
    overscan: 5,
  });
  const rows = list.getVirtualItems();
  const top = rows[0]?.start ?? 0;
  const bottom = list.getTotalSize() - (rows.at(-1)?.end ?? 0);
  return (
    <div ref={container} style={{ maxHeight: 'min(65dvh, 620px)', overflowY: 'auto', overflowAnchor: 'none' }}>
      <ul className="panel panel-flush rows">
        {top > 0 && <li aria-hidden style={{ height: top }} />}
        {rows.map(({ key, index }) => (
          <li key={key} ref={list.measureElement} data-index={index} aria-setsize={items.length} aria-posinset={index + 1}>
            {render(items[index])}
          </li>
        ))}
        {bottom > 0 && <li aria-hidden style={{ height: bottom }} />}
      </ul>
    </div>
  );
}
