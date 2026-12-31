import { useAuthStore } from '~/store/auth';
import { hasAccess } from '~/util/access';

/** Keep system-administration forms inaccessible to non-administrative users. */
export default defineNuxtRouteMiddleware(
  /** Redirects users without the system-administrator role to the dashboard. */ () => {
    if (!import.meta.client) return;
    if (!hasAccess(useAuthStore().user?.role, 'SYSTEM_ADMIN')) return navigateTo('/');
  },
);
