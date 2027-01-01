import { useLayoutEffect, useRef } from 'react';
import { Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { useText } from '../updates/hooks';
import type { Message } from './contracts';

const emojis = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

interface Props {
  message: Message;
  anchor: HTMLElement;
  close: () => void;
  readBy: string;
  deliveredBy: string;
  sentOnly?: boolean;
  react?: (emoji: string) => void;
  edit?: () => void;
  pin?: () => void;
  remove?: () => void;
}

// One native dialog for the selected message. It escapes the scrolling log, traps
// focus and returns focus to the trigger on dismissal.
export function MessageActions({ message, anchor, close, readBy, deliveredBy, sentOnly, react, edit, pin, remove }: Props) {
  const l = useText();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    const place = () => {
      if (!dialog.open) return;
      const target = anchor.getBoundingClientRect();
      const box = dialog.getBoundingClientRect();
      const edge = 10;
      const gap = 6;
      const { clientWidth, clientHeight } = document.documentElement;
      const x = target.left + (target.width - box.width) / 2;
      const below = clientHeight - target.bottom;
      // Prefer opening above a low message so the composer remains visible.
      const logBottom = anchor.closest('.thread-log')?.getBoundingClientRect().bottom ?? clientHeight;
      const rowBottom = anchor.closest('.message-row')?.getBoundingClientRect().bottom ?? target.bottom;
      const fitsBelow = Math.min(clientHeight, logBottom) - rowBottom >= box.height + gap + edge;
      const y = fitsBelow || (target.top < box.height + gap + edge && below >= target.top) ? target.bottom + gap : target.top - box.height - gap;
      dialog.style.left = Math.max(edge, Math.min(clientWidth - box.width - edge, x)) + 'px';
      dialog.style.top = Math.max(edge, Math.min(clientHeight - box.height - edge, y)) + 'px';
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    const messages = anchor.closest('.thread-content');
    if (messages) observer.observe(messages);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor]);

  const run = (action: () => void) => {
    ref.current?.close();
    close();
    action();
  };
  return (
    <dialog ref={ref} className="message-actions" aria-label={l('Message options', 'خيارات الرسالة')}
      onClose={close} onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}>
      <div>
        {react && (
          <div className="message-reactions" role="group" aria-label={l('Reactions', 'التفاعلات')}>
            {emojis.map((emoji) => {
              const current = message.reactions.find((r) => r.emoji === emoji);
              return (
                <button type="button" key={emoji} aria-pressed={!!current?.mine}
                  onClick={() => run(() => react(emoji))}>
                  {emoji}
                </button>
              );
            })}
          </div>
        )}
        {edit && <button type="button" onClick={() => run(edit)}><Pencil size={16} />{l('Edit', 'تعديل')}</button>}
        {pin && <button type="button" onClick={() => run(pin)}>
          {message.pinned ? <PinOff size={16} /> : <Pin size={16} />}
          {message.pinned ? l('Unpin', 'إلغاء التثبيت') : l('Pin', 'تثبيت')}
        </button>}
        {remove && <button type="button" className="message-delete" onClick={() => run(remove)}>
          <Trash2 size={16} />{l('Delete', 'حذف')}
        </button>}
        {sentOnly && <small>{l('Sent', 'تم الإرسال')}</small>}
        {deliveredBy && <small>{l('Delivered to', 'استلمها')} <bdi>{deliveredBy}</bdi></small>}
        {readBy && <small>{l('Read by', 'قرأها')} <bdi>{readBy}</bdi></small>}
      </div>
    </dialog>
  );
}
