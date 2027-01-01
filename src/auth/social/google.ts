/**
 * "Continue with Google" through Google Identity Services: Google draws the button and hands back an ID token (a signed JWT)
 * that the API validates (signature, issuer, audience = our client id, expiry). The script is loaded only when a client id is
 * configured and only on the sign-in and sign-up pages, so it is the one third-party script the app can load.
 */
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface GoogleId {
  initialize(config: { client_id: string; callback: (response: { credential?: string }) => void; auto_select?: boolean; ux_mode?: 'popup' }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

let loading: Promise<void> | null = null;

export function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    const timeout = window.setTimeout(fail, 30000);
    function fail() {
      window.clearTimeout(timeout);
      loading = null; // a later visit may try again (the network may have been down)
      script.remove();
      reject(new Error('Google sign-in could not be loaded.'));
    }
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Google warns when initialize() runs twice, so it runs once per client id and calls whichever handler is current.
let initializedFor: string | null = null;
let currentHandler: ((idToken: string) => void) | null = null;

export interface GoogleButtonOptions {
  clientId: string;
  locale: 'ar' | 'en';
  text: 'signin_with' | 'signup_with' | 'continue_with';
  /** Pixels; Google accepts 200 to 400. */
  width: number;
  onIdToken: (idToken: string) => void;
}

/** Draws Google's own button inside `parent` (Google does not allow a custom-drawn one for ID tokens). */
export function renderGoogleButton(parent: HTMLElement, options: GoogleButtonOptions): void {
  const id = window.google?.accounts?.id;
  if (!id) throw new Error('Google sign-in is not loaded.');
  currentHandler = options.onIdToken;
  if (initializedFor !== options.clientId) {
    id.initialize({
      client_id: options.clientId,
      callback: (response) => {
        if (response.credential) currentHandler?.(response.credential);
      },
      auto_select: false,
      ux_mode: 'popup',
    });
    initializedFor = options.clientId;
  }
  parent.replaceChildren();
  id.renderButton(parent, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: options.text,
    shape: 'rectangular',
    logo_alignment: 'left',
    locale: options.locale,
    width: Math.min(400, Math.max(200, Math.round(options.width))),
  });
}
