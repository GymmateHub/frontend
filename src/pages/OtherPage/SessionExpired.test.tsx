import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import SessionExpired from "./SessionExpired";
import { renderWithProviders } from "../../test/utils";

/** Stands in for the sign-in page and shows where it would send the user afterwards. */
function SignInProbe() {
  const state = useLocation().state as { from?: { pathname?: string } } | null;
  return <p>Sign-in form, then {state?.from?.pathname ?? "the home screen"}</p>;
}

const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/session-expired" element={<SessionExpired />} />
      <Route path="/login" element={<SignInProbe />} />
    </Routes>,
    { route }
  );

describe("SessionExpired (401)", () => {
  it("says the user needs to sign in, and sets the page title", async () => {
    renderAt("/session-expired");

    expect(screen.getByRole("heading", { level: 1, name: "You need to sign in" })).toBeInTheDocument();
    expect(screen.getByText(/your session may have expired/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home Page" })).toHaveAttribute("href", "/");
    await waitFor(() => expect(document.title).toBe("Session Expired | GymMateHub"));
  });

  it("returns the user to the page they were on after signing in", async () => {
    renderAt("/session-expired?from=%2Fmembers");

    expect(screen.getByText(/continue where you left off/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Sign in" }));

    expect(screen.getByText("Sign-in form, then /members")).toBeInTheDocument();
  });

  it.each(["//evil.example", "/\\evil.example", "https://evil.example", "/login"])(
    "ignores a return path that isn't a page of this app (%s)",
    async (from) => {
      renderAt(`/session-expired?from=${encodeURIComponent(from)}`);

      await userEvent.click(screen.getByRole("link", { name: "Sign in" }));

      expect(screen.getByText("Sign-in form, then the home screen")).toBeInTheDocument();
    }
  );

  it("reaches both actions with the keyboard, sign-in first", async () => {
    renderAt("/session-expired?from=%2Fmembers");
    const user = userEvent.setup();

    await user.tab();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Back to Home Page" })).toHaveFocus();
  });
});
