/**
 * Where members get the GymMateHub app, for the public join page (/join/<code>).
 * Build-time settings, https only, the same rules as the backend's login details email:
 *  - VITE_MEMBER_APP_DOWNLOAD_URL: one link for every phone (a store page or a deferred deep link);
 *  - otherwise VITE_MEMBER_APP_IOS_URL and VITE_MEMBER_APP_ANDROID_URL;
 *  - with none set, the page tells members to look the app up in their store.
 */
export const MEMBER_APP_NAME = "GymMateHub";

export interface MemberAppLinks {
  downloadUrl: string | null;
  iosUrl: string | null;
  androidUrl: string | null;
}

function httpsOrNull(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/** Read on each call so tests can stub the environment. */
export function memberAppLinks(): MemberAppLinks {
  return {
    downloadUrl: httpsOrNull(import.meta.env.VITE_MEMBER_APP_DOWNLOAD_URL),
    iosUrl: httpsOrNull(import.meta.env.VITE_MEMBER_APP_IOS_URL),
    androidUrl: httpsOrNull(import.meta.env.VITE_MEMBER_APP_ANDROID_URL),
  };
}
