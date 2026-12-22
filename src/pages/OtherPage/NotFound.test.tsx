import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, Route, Routes } from "react-router";
import NotFound from "./NotFound";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({
  auth: { isAuthenticated: false, isLoading: false, user: null as null | { role: string; permissions: string[] } },
}));
vi.mock("../../auth/auth.store", () => ({ useAuth: () => h.auth }));

const signedOut = () => {
  h.auth = { isAuthenticated: false, isLoading: false, user: null };
};
const signedInWith = (role: string, permissions: string[]) => {
  h.auth = { isAuthenticated: true, isLoading: false, user: { role, permissions } };
};

beforeEach(signedOut);

const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="*" element={<NotFound />} />
    </Routes>,
    { route }
  );

describe("NotFound (404)", () => {
  it("says the page wasn't found, names the path, and sets the page title", async () => {
    renderAt("/membrs");

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "We couldn't find that page" })).toBeInTheDocument();
    expect(screen.getByText("/membrs").tagName).toBe("CODE");
    expect(screen.getByText(/the link may be old or mistyped/i)).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Page Not Found | GymMateHub"));
  });

  it("shows the path as text, never as markup", () => {
    const { container } = renderAt('/<img src="x" onerror="alert(1)">');

    expect(screen.getByText('/<img src="x" onerror="alert(1)">').tagName).toBe("CODE");
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });

  it("cuts a long path short", () => {
    const long = `/${"a".repeat(300)}`;
    renderAt(long);

    const shown = document.querySelector("main code")!.textContent!;
    expect(shown).toHaveLength(50);
    expect(shown.endsWith("…")).toBe(true);
    expect(long.startsWith(shown.slice(0, -1))).toBe(true);
  });

  it("offers a signed-out visitor sign-in and the home page, and nothing from the app", () => {
    renderAt("/settings/billing/old");

    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Go to home page" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Go to dashboard" })).not.toBeInTheDocument();
  });

  it.each([
    ["gym staff", "MANAGER", ["org:view", "members:view"], "/dashboard"],
    ["a platform admin", "SUPER_ADMIN", ["platform:admin"], "/admin-dashboard"],
    ["a member", "MEMBER", ["self:service"], "/member-app"],
  ])("sends %s to their home screen", (_who, role, permissions, home) => {
    signedInWith(role, permissions);
    renderAt("/members/missing");

    expect(screen.getByRole("link", { name: "Go to dashboard" })).toHaveAttribute("href", home);
    expect(screen.queryByRole("link", { name: "Go to sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Go to home page" })).not.toBeInTheDocument();
  });

  it("shows no session action until the stored session has been read", () => {
    h.auth = { isAuthenticated: false, isLoading: true, user: null };
    renderAt("/missing");

    expect(screen.queryByRole("link", { name: "Go to sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Go to dashboard" })).not.toBeInTheDocument();
  });

  it("offers Go back only after a page of this app, and goes back there", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Link to="/old-link">An old link</Link>} />
        <Route path="*" element={<NotFound />} />
      </Routes>,
      { route: "/" }
    );

    await user.click(screen.getByRole("link", { name: "An old link" }));
    expect(screen.getByRole("heading", { level: 1, name: "We couldn't find that page" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go back" }));

    expect(screen.getByRole("link", { name: "An old link" })).toBeInTheDocument();
  });

  it("has no Go back on the first page of a visit", () => {
    renderAt("/missing");

    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeInTheDocument();
  });

  it("moves focus to the heading, then reaches the actions with the keyboard, main action first", async () => {
    const user = userEvent.setup();
    renderAt("/missing");

    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Go to home page" })).toHaveFocus();
  });
});
