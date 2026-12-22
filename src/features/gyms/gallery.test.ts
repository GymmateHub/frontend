import { describe, expect, it } from "vitest";
import {
  MAX_GALLERY_PHOTOS,
  MAX_GALLERY_URL_LENGTH,
  checkNewPhoto,
  galleryUrlsOf,
  movePhoto,
  sameGallery,
  validateGallery,
} from "./gallery";

const photo = (n: number) => `https://cdn.example.com/gym/${n}.jpg`;
const photos = (count: number) => Array.from({ length: count }, (_, i) => photo(i + 1));

describe("galleryUrlsOf", () => {
  it("reads the saved list", () => {
    expect(galleryUrlsOf({ galleryUrls: [photo(1), photo(2)] })).toEqual([photo(1), photo(2)]);
  });

  it("treats a missing or null list as empty (backends from before the gallery)", () => {
    expect(galleryUrlsOf({})).toEqual([]);
    expect(galleryUrlsOf({ galleryUrls: null })).toEqual([]);
    expect(galleryUrlsOf(undefined)).toEqual([]);
  });
});

describe("checkNewPhoto (same rules as PUT /gyms/{id}/gallery)", () => {
  it("accepts an https link and trims it", () => {
    expect(checkNewPhoto(`  ${photo(1)} `, [])).toEqual({ ok: true, url: photo(1) });
  });

  it("rejects a blank link", () => {
    expect(checkNewPhoto("   ", [])).toEqual({ ok: false, error: "Paste a link to a photo." });
  });

  it.each([
    "http://cdn.example.com/gym.jpg",
    "HTTPS://cdn.example.com/gym.jpg",
    "cdn.example.com/gym.jpg",
    "ftp://cdn.example.com/gym.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
  ])("rejects %s because only https:// links are allowed", (url) => {
    expect(checkNewPhoto(url, [])).toEqual({ ok: false, error: "Photo links must start with https://" });
  });

  it("rejects an https prefix without an address", () => {
    const result = checkNewPhoto("https://", []);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/complete link/);
  });

  it(`allows links up to ${MAX_GALLERY_URL_LENGTH} characters, not one more`, () => {
    const base = "https://cdn.example.com/";
    const longest = base + "a".repeat(MAX_GALLERY_URL_LENGTH - base.length);
    expect(checkNewPhoto(longest, [])).toEqual({ ok: true, url: longest });

    const result = checkNewPhoto(longest + "a", []);
    expect(result).toEqual({
      ok: false,
      error: `Links can be at most ${MAX_GALLERY_URL_LENGTH} characters. This one has ${MAX_GALLERY_URL_LENGTH + 1}.`,
    });
  });

  it("measures the length after trimming, as the backend does", () => {
    const base = "https://cdn.example.com/";
    const longest = base + "a".repeat(MAX_GALLERY_URL_LENGTH - base.length);
    expect(checkNewPhoto(`   ${longest}   `, []).ok).toBe(true);
  });

  it("rejects a photo that is already in the gallery, even with extra spaces", () => {
    expect(checkNewPhoto(` ${photo(2)}`, [photo(1), photo(2)])).toEqual({
      ok: false,
      error: "This photo is already in the gallery.",
    });
  });

  it(`refuses a ${MAX_GALLERY_PHOTOS + 1}th photo`, () => {
    expect(checkNewPhoto(photo(99), photos(MAX_GALLERY_PHOTOS - 1)).ok).toBe(true);
    expect(checkNewPhoto(photo(99), photos(MAX_GALLERY_PHOTOS))).toEqual({
      ok: false,
      error: "The gallery holds up to 12 photos. Remove one to add another.",
    });
  });
});

describe("validateGallery", () => {
  it("accepts an empty list (clears the gallery) and a full valid one", () => {
    expect(validateGallery([])).toBeNull();
    expect(validateGallery(photos(MAX_GALLERY_PHOTOS))).toBeNull();
  });

  it("rejects more than 12 photos", () => {
    expect(validateGallery(photos(MAX_GALLERY_PHOTOS + 2))).toBe("The gallery holds up to 12 photos. Remove 2 to save.");
  });

  it("names the photo that breaks a rule", () => {
    expect(validateGallery([photo(1), "http://cdn.example.com/2.jpg"])).toBe(
      "Photo 2: Photo links must start with https://"
    );
    expect(validateGallery([photo(1), " "])).toBe("Photo 2: Paste a link to a photo.");
    expect(validateGallery([photo(1), photo(2), ` ${photo(1)} `])).toBe("Photo 3 is already in the gallery.");
  });
});

describe("movePhoto / sameGallery", () => {
  it("moves a photo without touching the original list", () => {
    const list = [photo(1), photo(2), photo(3)];
    expect(movePhoto(list, 2, 0)).toEqual([photo(3), photo(1), photo(2)]);
    expect(movePhoto(list, 0, 1)).toEqual([photo(2), photo(1), photo(3)]);
    expect(list).toEqual([photo(1), photo(2), photo(3)]);
  });

  it("ignores moves outside the list", () => {
    expect(movePhoto([photo(1), photo(2)], 0, -1)).toEqual([photo(1), photo(2)]);
    expect(movePhoto([photo(1), photo(2)], 1, 2)).toEqual([photo(1), photo(2)]);
  });

  it("compares order as well as content", () => {
    expect(sameGallery([photo(1), photo(2)], [photo(1), photo(2)])).toBe(true);
    expect(sameGallery([photo(1), photo(2)], [photo(2), photo(1)])).toBe(false);
    expect(sameGallery([photo(1)], [photo(1), photo(2)])).toBe(false);
  });
});
