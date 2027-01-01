// Only connection state is shared. Request paths, bodies and credentials never enter this store.
const listeners = new Set<() => void>();
let slow = 0;
let unavailable = false;
let liveDown = false;

export const offline = () => navigator.onLine === false;
export const connectionState = () =>
  offline() ? 'offline' : unavailable ? 'unavailable' : slow ? 'slow' : liveDown ? 'reconnecting' : 'online';
const notify = () => listeners.forEach((listener) => listener());

export function subscribeConnection(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('offline', listener);
  window.addEventListener('online', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('offline', listener);
    window.removeEventListener('online', listener);
  };
}

export function trackSlowRequest() {
  let visible = false;
  const timer = setTimeout(() => {
    visible = true;
    slow++;
    notify();
  }, 5000);
  return () => {
    clearTimeout(timer);
    if (visible) {
      slow--;
      notify();
    }
  };
}

export function setUnavailable(value: boolean) {
  if (unavailable === value) return;
  unavailable = value;
  notify();
}

export function setLiveDown(value: boolean) {
  if (liveDown === value) return;
  liveDown = value;
  notify();
}

export const retryEvent = 'estehlaky-retry';
