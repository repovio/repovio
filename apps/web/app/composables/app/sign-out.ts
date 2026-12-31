import { useAuthStore } from '~/store/auth';

/** End the session from any control and share the pending state between them. */
export function useSignOut() {
  const auth = useAuthStore();
  const signingOut = useState<boolean>('repovio.signing-out', /** Starts without a request. */ () => false);
  const cleanupFailed = useState<boolean>(
    'repovio.sign-out-cleanup-failed',
    /** Starts without a failure. */ () => false,
  );

  /**
   * End the browser session before returning to the public sign-in route.
   *
   * @param force - Whether the session ends although this browser is still registered for push notifications.
   */
  async function signOut(force = false): Promise<void> {
    if (signingOut.value) return;

    signingOut.value = true;
    try {
      await auth.signOut(force);
      cleanupFailed.value = false;
      await navigateTo('/auth/signin');
    } catch {
      if (auth.user) cleanupFailed.value = true;
      else await navigateTo('/auth/signin');
    } finally {
      signingOut.value = false;
    }
  }

  return { cleanupFailed, signingOut, signOut };
}
