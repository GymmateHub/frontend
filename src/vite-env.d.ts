/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  /** Canonical public origin for SEO tags, e.g. https://gymmatehub.com */
  readonly VITE_SITE_URL?: string;
  /** Member app links for the public join page (https only); see src/config/memberApp.ts. */
  readonly VITE_MEMBER_APP_DOWNLOAD_URL?: string;
  readonly VITE_MEMBER_APP_IOS_URL?: string;
  readonly VITE_MEMBER_APP_ANDROID_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
