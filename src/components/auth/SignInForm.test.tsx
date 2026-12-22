import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";

const h = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), toastError: vi.fn() }));
vi.mock("@/api/axios", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/axios")>()),
  default: { post: h.post, get: h.get },
}));
vi.mock("sonner", () => ({ toast: { error: h.toastError, success: vi.fn() } }));

import SignInForm from "./SignInForm";
import { AuthProvider } from "../../auth/auth.store";

function renderSignIn() {
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<SignInForm />} />
          <Route path="/verify-email" element={<p>Verify email page</p>} />
          <Route path="/member-app" element={<p>Member app page</p>} />
          <Route path="/dashboard" element={<p>Dashboard page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function signIn(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText("info@gmail.com"), email);
  await user.type(screen.getByPlaceholderText("Enter your password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

const loginReply = (data: Record<string, unknown>) => ({ data: { success: true, message: "Login successful", data } });

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.get.mockResolvedValue({ data: { data: { permissions: [] } } });
});

describe("SignInForm — member with a temporary password", () => {
  beforeEach(() => {
    h.post.mockResolvedValue(
      loginReply({
        accessToken: null,
        refreshToken: null,
        userId: "user-7",
        email: "ada@example.com",
        firstName: "Ada",
        lastName: "Obi",
        role: "MEMBER",
        organisationId: "org-1",
        gymId: "gym-1",
        // Even unverified, this member belongs in the app, not the web's OTP screen.
        emailVerified: false,
        permissions: ["self:service"],
        passwordChangeRequired: true,
        passwordChangeToken: "pct-secret-123",
      })
    );
  });

  it("sends them to the app to choose their own password", async () => {
    renderSignIn();
    await signIn("ada@example.com", "Temp-Pass-2026");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Finish setting up your account in the GymMateHub app: it will ask you to choose your own password."
    );
    expect(h.post).toHaveBeenCalledWith("/auth/login", { email: "ada@example.com", password: "Temp-Pass-2026" });
    // Not a failed sign-in.
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it("stays signed out: stores nothing, keeps no temporary password and goes nowhere", async () => {
    renderSignIn();
    await signIn("ada@example.com", "Temp-Pass-2026");
    await screen.findByRole("status");

    // No tokens, no user, and not the password-change token (that one is for the app).
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(screen.getByPlaceholderText("Enter your password")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText("Verify email page")).not.toBeInTheDocument();
    expect(screen.queryByText("Member app page")).not.toBeInTheDocument();
  });
});

describe("SignInForm — unchanged cases", () => {
  it("signs staff in as before", async () => {
    h.post.mockResolvedValue(
      loginReply({
        accessToken: "access-1",
        refreshToken: "refresh-1",
        userId: "user-1",
        email: "owner@example.com",
        firstName: "Olu",
        lastName: "Ade",
        role: "OWNER",
        organisationId: "org-1",
        gymId: "gym-1",
        emailVerified: true,
        permissions: ["members:view"],
        passwordChangeRequired: false,
        passwordChangeToken: null,
      })
    );
    renderSignIn();
    await signIn("owner@example.com", "a-long-password");

    expect(await screen.findByText("Dashboard page")).toBeInTheDocument();
    expect(localStorage.getItem("gymmate_access_token")).toBe("access-1");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("still reports a rejected sign-in as an error", async () => {
    h.post.mockRejectedValue(Object.assign(new Error("Invalid email or password"), { response: { data: { message: "Invalid email or password" } } }));
    renderSignIn();
    await signIn("ada@example.com", "wrong");

    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("Invalid email or password"));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
