/**
 * Best-effort country detection for sign-up, without calling a third-party geolocation
 * service (which would leak the visitor's IP). The country decides the gym's default currency
 * on the server, so a wrong guess shows owners the wrong currency everywhere.
 *
 * Order of trust: the phone's international dial code, then the browser timezone.
 * Returns an ISO 3166 alpha-2 code the backend understands, or undefined when unsure so the
 * server applies the platform default (Nigeria) instead of a wrong one.
 */

/** Longest prefix first within each entry is handled by sorting at lookup time. */
const DIAL_CODES: Record<string, string> = {
  "234": "NG",
  "233": "GH",
  "254": "KE",
  "27": "ZA",
  "44": "GB",
  "353": "IE",
  "31": "NL",
  "34": "ES",
  "39": "IT",
  "49": "DE",
  "33": "FR",
  "61": "AU",
  // +1 is shared by the US and Canada; the timezone decides, see countryFromTimezone.
};

const TIMEZONE_COUNTRIES: Record<string, string> = {
  "Africa/Lagos": "NG",
  "Africa/Accra": "GH",
  "Africa/Nairobi": "KE",
  "Africa/Johannesburg": "ZA",
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Amsterdam": "NL",
  "Europe/Madrid": "ES",
  "Europe/Rome": "IT",
  "Europe/Berlin": "DE",
  "Europe/Paris": "FR",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Australia/Perth": "AU",
  "Australia/Brisbane": "AU",
};

const US_TIMEZONE = /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana\/.+|Kentucky\/.+)$/;
const CANADA_TIMEZONE = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina)$/;

export function countryFromPhone(phone: string | undefined): string | undefined {
  const digits = (phone ?? "").trim();
  if (!digits.startsWith("+")) return undefined;
  const national = digits.slice(1).replace(/\D/g, "");
  const prefixes = Object.keys(DIAL_CODES).sort((a, b) => b.length - a.length);
  const match = prefixes.find((p) => national.startsWith(p));
  return match ? DIAL_CODES[match] : undefined;
}

export function countryFromTimezone(timezone: string | undefined): string | undefined {
  if (!timezone) return undefined;
  if (TIMEZONE_COUNTRIES[timezone]) return TIMEZONE_COUNTRIES[timezone];
  if (US_TIMEZONE.test(timezone)) return "US";
  if (CANADA_TIMEZONE.test(timezone)) return "CA";
  return undefined;
}

export function detectCountry(phone: string | undefined, timezone: string | undefined): string | undefined {
  return countryFromPhone(phone) ?? countryFromTimezone(timezone);
}
