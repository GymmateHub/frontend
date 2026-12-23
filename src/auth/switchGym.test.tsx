import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const tokenStorage = vi.hoisted(() => ({ removeCurrentGym: vi.fn(), setCurrentGym: vi.fn() }));
vi.mock("@/api/axios", () => ({
  default: http,
  tokenStorage,
  waitForPendingRefresh: vi.fn(),
  getErrorMessage: (e: unknown) => String(e),
}));

import { AuthProvider, useAuth } from "./auth.store";
import { queryClient } from "@/api/queryClient";

const owner = { userId: "u1", email: "a@b.test", firstName: "Ada", lastName: "Obi", role: "GYM_OWNER", organisationId: "o1", gymId: "g1", permissions: ["org:view"] };

let auth: ReturnType<typeof useAuth>;
function Probe() {
  auth = useAuth();
  return null;
}

function renderAuth(user: object) {
  localStorage.setItem("gymmate_access_token", "t");
  localStorage.setItem("gymmate_user", JSON.stringify(user));
  render(
    <MemoryRouter>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </MemoryRouter>
  );
}

const storedUser = () => JSON.parse(localStorage.getItem("gymmate_user") ?? "null");

beforeEach(() => {
  queryClient.clear();
  http.get.mockResolvedValue({ data: { data: { id: "u1", permissions: ["org:view"] } } });
});
afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("switchGym", () => {
  it("asks the API for tokens scoped to the picked location", async () => {
    http.post.mockResolvedValue({
      data: { success: true, data: { gymId: "g2", organisationId: "o1", accessToken: "t2", refreshToken: "r2" } },
    });
    renderAuth(owner);

    await act(() => auth.switchGym("g2"));

    expect(http.post).toHaveBeenCalledWith("/auth/switch-gym/g2");
    expect(localStorage.getItem("gymmate_access_token")).toBe("t2");
    expect(tokenStorage.setCurrentGym).toHaveBeenCalledWith("g2");
    await waitFor(() => expect(auth.user?.gymId).toBe("g2"));
  });

  it("only changes the stored gym for a platform admin acting inside an organisation", async () => {
    renderAuth({ ...owner, role: "SUPER_ADMIN", organisationId: null, gymId: "", actingOrg: { id: "o1", name: "Acme" } });

    await act(() => auth.switchGym("g2"));

    expect(http.post).not.toHaveBeenCalled();
    expect(tokenStorage.setCurrentGym).toHaveBeenCalledWith("g2");
    expect(storedUser()).toMatchObject({ gymId: "g2", actingOrg: { id: "o1", name: "Acme" } });
    expect(auth.user?.gymId).toBe("g2");
  });
});
