import { group } from 'k6';
import { api } from '../lib/api.ts';
import { checkJson, checkSession as checkSessionBody } from '../lib/checks.ts';
import { think } from '../lib/utils.ts';

/** Journey: the Auth.js calls every page makes on load (session) and the sign-in dialog makes. */
export function checkSession(): void {
  group('Auth endpoints', () => {
    checkSessionBody(api.authSession(), 'anonymous session', false);

    if (Math.random() < 0.3) {
      checkJson(api.authProviders(), 'providers', (b) => typeof b === 'object' && b !== null && 'google' in b);
      checkJson(api.authCsrf(), 'csrf', (b) => typeof (b as { csrfToken?: unknown }).csrfToken === 'string');
    }
  });
  think();
}
