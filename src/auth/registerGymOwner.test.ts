import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/api/axios", () => ({
  default: { post },
  tokenStorage: {},
  waitForPendingRefresh: vi.fn(),
}));
vi.mock("@/api/queryClient", () => ({ queryClient: {} }));

import { registerGymOwner } from "./auth.store";

beforeEach(() => {
  vi.clearAllMocks();
  post.mockResolvedValue({ data: { data: { id: "u1" }, message: "ok" } });
});

const register = (phone: string | undefined, timezone?: string) =>
  registerGymOwner("a@b.test", "pw", "Ada", "Obi", phone, "Org", "Gym", timezone);

describe("registerGymOwner country/timezone", () => {
  it("sends Nigeria for a Nigerian phone number, so the gym defaults to Naira", async () => {
    await register("+2348167469327", "Africa/Lagos");
    expect(post.mock.calls[0][1]).toMatchObject({ country: "NG", timezone: "Africa/Lagos" });
  });

  it("uses the timezone when the phone isn't international", async () => {
    await register("08167469327", "Africa/Lagos");
    expect(post.mock.calls[0][1].country).toBe("NG");
  });

  it("sends no country when it can't tell — never the old hard-coded 'United States'", async () => {
    await register(undefined, "UTC");
    expect(post.mock.calls[0][1].country).toBeUndefined();
  });

  it("respects an explicit country", async () => {
    await registerGymOwner("a@b.test", "pw", "Ada", "Obi", "+2348167469327", "Org", "Gym", "Africa/Lagos", "GH");
    expect(post.mock.calls[0][1].country).toBe("GH");
  });
});
