import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/axios", () => ({
  default: http,
  tokenStorage: { removeCurrentGym: vi.fn(), setCurrentGym: vi.fn() },
  waitForPendingRefresh: vi.fn(),
  getErrorMessage: (e: unknown) => String(e),
}));

import { AuthProvider } from "./auth.store";
import { queryClient } from "@/api/queryClient";

const storedUser = { userId: "u1", email: "a@b.test", firstName: "Ada", lastName: "Obi", role: "GYM_OWNER", organisationId: "o1", gymId: "g1", permissions: ["members:view"] };

beforeEach(() => {
  queryClient.clear();
  localStorage.setItem("gymmate_access_token", "t");
  localStorage.setItem("gymmate_user", JSON.stringify(storedUser));
  http.get.mockResolvedValue({ data: { data: { id: "u1", permissions: ["members:view"] } } });
});
afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("AuthProvider bootstrap", () => {
  it("asks /users/me once per page load, even under StrictMode and when the user is restored from storage", async () => {
    render(
      <StrictMode>
        <MemoryRouter>
          <AuthProvider>
            <div />
          </AuthProvider>
        </MemoryRouter>
      </StrictMode>
    );
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    // let the effect re-run for the restored user
    await new Promise((r) => setTimeout(r, 50));

    expect(http.get.mock.calls.filter(([u]) => u === "/users/me")).toHaveLength(1);
  });
});
