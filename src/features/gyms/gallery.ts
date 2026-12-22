/**
 * Gym photo gallery rules. They mirror the backend's validation of `PUT /gyms/{id}/gallery`
 * (at most 12 links, each trimmed, non-blank, https only, at most 500 characters, no
 * duplicates), so the dashboard catches a bad link before the API rejects the whole list.
 */
import type { GymResponse } from "./gyms.api";

export const MAX_GALLERY_PHOTOS = 12;
export const MAX_GALLERY_URL_LENGTH = 500;

/** The saved gallery. Backends from before the gallery omit the field, which means no photos. */
export function galleryUrlsOf(gym: Pick<GymResponse, "galleryUrls"> | null | undefined): string[] {
  const urls = gym?.galleryUrls;
  return Array.isArray(urls) ? urls.filter((url): url is string => typeof url === "string") : [];
}

/** Why a single link can't be in the gallery, or null when it can. Expects a trimmed link. */
function problemWithUrl(url: string): string | null {
  if (!url) return "Paste a link to a photo.";
  if (url.length > MAX_GALLERY_URL_LENGTH) {
    return `Links can be at most ${MAX_GALLERY_URL_LENGTH} characters. This one has ${url.length}.`;
  }
  // The backend checks the scheme literally, so "HTTPS://" or "http://" would be rejected there.
  if (!url.startsWith("https://")) return "Photo links must start with https://";
  try {
    if (!new URL(url).hostname) throw new Error("no host");
  } catch {
    return "That doesn't look like a complete link. Copy the photo's address from your browser.";
  }
  return null;
}

export type AddPhotoResult = { ok: true; url: string } | { ok: false; error: string };

/** Checks a pasted link before it is added to `current`. The added link is trimmed. */
export function checkNewPhoto(raw: string, current: readonly string[]): AddPhotoResult {
  if (current.length >= MAX_GALLERY_PHOTOS) {
    return { ok: false, error: `The gallery holds up to ${MAX_GALLERY_PHOTOS} photos. Remove one to add another.` };
  }
  const url = raw.trim();
  const problem = problemWithUrl(url);
  if (problem) return { ok: false, error: problem };
  if (current.includes(url)) return { ok: false, error: "This photo is already in the gallery." };
  return { ok: true, url };
}

/** Why the whole list would be rejected by the API, or null when it is fine to save. */
export function validateGallery(urls: readonly string[]): string | null {
  if (urls.length > MAX_GALLERY_PHOTOS) {
    return `The gallery holds up to ${MAX_GALLERY_PHOTOS} photos. Remove ${urls.length - MAX_GALLERY_PHOTOS} to save.`;
  }
  const seen = new Set<string>();
  for (const [index, raw] of urls.entries()) {
    const url = raw.trim();
    const problem = problemWithUrl(url);
    if (problem) return `Photo ${index + 1}: ${problem}`;
    if (seen.has(url)) return `Photo ${index + 1} is already in the gallery.`;
    seen.add(url);
  }
  return null;
}

/** Same links in the same order. */
export function sameGallery(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((url, index) => url === b[index]);
}

/** A copy of `urls` with the photo at `from` moved to `to`. */
export function movePhoto(urls: readonly string[], from: number, to: number): string[] {
  const next = [...urls];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [photo] = next.splice(from, 1);
  next.splice(to, 0, photo);
  return next;
}
