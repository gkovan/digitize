import type { AppConfig } from './config';

/** Leaving the app: sign-in, sign-out and expired sign-in. */

const EXPIRED_FLAG_KEY = 'digitize.sign-in-expired';

let leaving = false;
let signingIn = false;

type RemoveUser = () => Promise<void>;

/** True once sign-out or expiry has started, until the browser loads a new page. */
export function isLeaving(): boolean {
  return leaving;
}

/** Opens the hosted sign-in screen. */
export function startSignIn(signinRedirect: () => Promise<void>): void {
  signingIn = true;
  void signinRedirect();
}

/** Clears the local user, then signs out of the hosted sign-in. Runs once per page. */
function leave(removeUser: RemoveUser, config: AppConfig): void {
  leaving = true;
  const logoutUrl =
    `${config.cognitoDomain}/logout` +
    `?client_id=${encodeURIComponent(config.clientId)}` +
    `&logout_uri=${encodeURIComponent(`${window.location.origin}/`)}`;
  void removeUser()
    .catch((error: unknown) => {
      console.error('Could not clear the local sign-in', error);
    })
    .finally(() => {
      window.location.assign(logoutUrl);
    });
}

export function signOut(removeUser: RemoveUser, config: AppConfig): void {
  if (leaving) return;
  sessionStorage.removeItem(EXPIRED_FLAG_KEY);
  leave(removeUser, config);
}

export function expireSession(removeUser: RemoveUser, config: AppConfig): void {
  if (leaving) return;
  sessionStorage.setItem(EXPIRED_FLAG_KEY, '1');
  leave(removeUser, config);
}

export function hasExpiredFlag(): boolean {
  return sessionStorage.getItem(EXPIRED_FLAG_KEY) !== null;
}

export function clearExpiredFlag(): void {
  sessionStorage.removeItem(EXPIRED_FLAG_KEY);
}

export function resetSessionForTests(): void {
  leaving = false;
  signingIn = false;
}

// Pressing Back can restore this page from the back/forward cache, still in its
// waiting state. Load the home page afresh instead.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && (leaving || signingIn)) {
    window.location.replace('/');
  }
});
