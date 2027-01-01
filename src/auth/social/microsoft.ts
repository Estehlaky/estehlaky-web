/**
 * "Continue with Microsoft" with the authorization-code flow and PKCE, done by hand so no third-party script is needed:
 *   1. send the browser to Microsoft with a random state and a PKCE challenge (the verifier stays in this tab's storage);
 *   2. Microsoft sends it back to /auth/callback/microsoft with ?code=...&state=...;
 *   3. this app checks the state and exchanges the code, with the verifier, for an ID token (a signed JWT);
 *   4. the API validates that ID token (signature, issuer, audience = our client id, expiry).
 * No secret is involved: PKCE is what protects the code, and the redirect URI must be registered as a "Single-page application".
 */
export const MICROSOFT_CALLBACK_PATH = '/auth/callback/microsoft';

const STORAGE_KEY = 'estehlaky.microsoft.signin';
const SCOPE = 'openid profile email';
/** A sign-in started longer ago than this is abandoned. */
const MAX_AGE_MS = 10 * 60 * 1000;

export interface MicrosoftConfig {
  clientId: string;
  tenantId: string;
}

export type SocialErrorKind = 'cancelled' | 'invalid' | 'expired' | 'exchange' | 'unavailable';

export class SocialError extends Error {
  constructor(
    public readonly kind: SocialErrorKind,
    message?: string,
  ) {
    super(message ?? kind);
    this.name = 'SocialError';
  }
}

// ---------------------------------------------------------------- PKCE helpers (RFC 7636)

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomString(byteLength = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

/** code_challenge = BASE64URL(SHA-256(code_verifier)) */
export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export function redirectUri(origin: string): string {
  return `${origin}${MICROSOFT_CALLBACK_PATH}`;
}

export function authorizeUrl(p: { config: MicrosoftConfig; origin: string; state: string; challenge: string }): string {
  const query = new URLSearchParams({
    client_id: p.config.clientId,
    response_type: 'code',
    redirect_uri: redirectUri(p.origin),
    response_mode: 'query',
    scope: SCOPE,
    state: p.state,
    code_challenge: p.challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `https://login.microsoftonline.com/${p.config.tenantId}/oauth2/v2.0/authorize?${query}`;
}

// ---------------------------------------------------------------- the two halves of the flow

interface Pending {
  state: string;
  verifier: string;
  startedAt: number;
}

/** Step 1: remember the secrets for this attempt in this tab, then leave for Microsoft. */
export async function startMicrosoftSignIn(config: MicrosoftConfig): Promise<void> {
  if (!globalThis.crypto?.subtle) throw new SocialError('unavailable', 'This browser cannot sign in with Microsoft here (it needs https).');
  const state = randomString(16);
  const verifier = randomString(32);
  const challenge = await codeChallenge(verifier);
  const pending: Pending = { state, verifier, startedAt: Date.now() };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  location.assign(authorizeUrl({ config, origin: location.origin, state, challenge }));
}

function takePending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY); // one use, whatever happens next
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Pending>;
    return typeof value.state === 'string' && typeof value.verifier === 'string' && typeof value.startedAt === 'number'
      ? (value as Pending)
      : null;
  } catch {
    return null;
  }
}

/** Steps 2 and 3: check what Microsoft sent back and exchange the code for the ID token. */
export async function completeMicrosoftSignIn(
  search: string,
  config: MicrosoftConfig,
  origin: string = location.origin,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<string> {
  const params = new URLSearchParams(search);
  const pending = takePending();

  const error = params.get('error');
  if (error) throw new SocialError(error === 'access_denied' ? 'cancelled' : 'exchange', params.get('error_description') ?? error);

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) throw new SocialError('invalid');
  if (!pending) throw new SocialError('expired'); // opened in another tab, or storage was cleared
  if (pending.state !== state) throw new SocialError('invalid');
  if (now() - pending.startedAt > MAX_AGE_MS) throw new SocialError('expired');

  let response: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    response = await fetchImpl(`https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/token`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri(origin),
        code_verifier: pending.verifier,
        scope: SCOPE,
      }),
    });
  } catch {
    clearTimeout(timer);
    throw new SocialError('exchange', 'Microsoft could not be reached.');
  }

  let body: { id_token?: unknown; error_description?: unknown } = {};
  try {
    body = (await response.json()) as typeof body;
  } catch {
    /* handled below */
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok || typeof body.id_token !== 'string' || body.id_token === '') {
    throw new SocialError('exchange', typeof body.error_description === 'string' ? body.error_description : undefined);
  }
  return body.id_token;
}
