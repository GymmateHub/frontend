import { afterEach, describe, expect, it, vi } from "vitest";
import { memberAppLinks } from "./memberApp";

afterEach(() => vi.unstubAllEnvs());

describe("memberAppLinks", () => {
  it("has no links until they are configured", () => {
    vi.stubEnv("VITE_MEMBER_APP_DOWNLOAD_URL", "");
    vi.stubEnv("VITE_MEMBER_APP_IOS_URL", "");
    vi.stubEnv("VITE_MEMBER_APP_ANDROID_URL", "");
    expect(memberAppLinks()).toEqual({ downloadUrl: null, iosUrl: null, androidUrl: null });
  });

  it("keeps https links and drops anything else", () => {
    vi.stubEnv("VITE_MEMBER_APP_DOWNLOAD_URL", " https://go.example.com/gymmatehub ");
    vi.stubEnv("VITE_MEMBER_APP_IOS_URL", "http://apps.apple.com/app/id1");
    vi.stubEnv("VITE_MEMBER_APP_ANDROID_URL", "javascript:alert(1)");
    expect(memberAppLinks()).toEqual({
      downloadUrl: "https://go.example.com/gymmatehub",
      iosUrl: null,
      androidUrl: null,
    });
  });
});
