import { SITE } from "@/config/site";

/**
 * A join code is the organisation's slug. Members type it in the member app's
 * "Join my gym" step, and POST /auth/register/member sends it as `gymSlug`.
 *
 * Same rule as the app's validator (gymmate_mobile core/util/validators.dart):
 * lower-case letters and digits in groups joined by single hyphens.
 */
const JOIN_CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LENGTH = 100;

export function isJoinCode(value: string | null | undefined): value is string {
  return !!value && value.length <= MAX_LENGTH && JOIN_CODE.test(value);
}

/**
 * The public page a scanned QR code opens: it shows the code and where to get
 * the app. The app also accepts the whole link in place of the code.
 */
export function joinLink(code: string): string {
  return `${SITE.url}/join/${encodeURIComponent(code)}`;
}
