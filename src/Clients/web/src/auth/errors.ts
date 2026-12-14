import { ApiError } from '../api/sdk';
import type { MessageKey } from '../i18n/messages';

/**
 * Maps the uniform RFC9457 problem details to a user-facing message key. The server never
 * reveals whether an email exists, so 400/401/409 stay deliberately generic.
 */
export function authErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'auth.error.invalidCredentials';
    if (error.status === 409) return 'auth.error.emailTaken';
    if (error.status === 429) return 'auth.error.rateLimited';

    if (error.status === 400) {
      const code = error.problem.code ?? error.problem.title ?? '';
      if (code.startsWith('password')) return 'auth.error.passwordWeak';
      if (code.startsWith('token') || code.startsWith('mfa')) return 'auth.error.invalidToken';
    }
  }

  return 'auth.error.generic';
}
