import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import App from "./App";

/**
 * The real route table in App.tsx, with stand-ins for the pages so only the
 * routing is under test.
 */
const h = vi.hoisted(() => ({
  route: "/",
  auth: { isAuthenticated: false, isLoading: false, user: null as null | { role: string; permissions: string[] } },
}));

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    // App brings its own BrowserRouter; open the test's URL in memory instead.
    BrowserRouter: ({ children }: { children: ReactNode }) => (
      <actual.MemoryRouter initialEntries={[h.route]}>{children}</actual.MemoryRouter>
    ),
  };
});
vi.mock("./auth/auth.store", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useAuth: () => h.auth,
}));

const page = (name: string) => ({ default: () => <h1>{name}</h1> });
vi.mock("./layout/AppLayout", async () => {
  const { Outlet } = await import("react-router");
  return { default: () => <div data-testid="app-layout"><Outlet /></div> };
});
vi.mock("./layout/LandingLayout", async () => {
  const { Outlet } = await import("react-router");
  return { default: () => <Outlet /> };
});
vi.mock("./pages/landing/landing-pages", () => ({
  LANDING_PAGES: [
    { path: "/", Component: () => <h1>Landing home</h1> },
    { path: "/features", Component: () => <h1>Landing features</h1> },
  ],
}));
vi.mock("./pages/AuthPages/SignIn", () => page("Sign-in page"));
vi.mock("./pages/AuthPages/ResetPassword", () => page("Reset-password page"));
vi.mock("./pages/AuthPages/AcceptInvite", () => page("Accept-invite page"));
vi.mock("./pages/app/DashboardPage", () => page("Dashboard page"));
vi.mock("./pages/app/MembersPage", () => page("Members page"));
vi.mock("./pages/OtherPage/MemberAppNotice", () => page("Member-app notice"));

const NOT_FOUND = { level: 1, name: "We couldn't find that page" } as const;

const signedOut = () => {
  h.auth = { isAuthenticated: false, isLoading: false, user: null };
};
const signedInAsManager = () => {
  h.auth = {
    isAuthenticated: true,
    isLoading: false,
    user: { role: "MANAGER", permissions: ["org:view", "members:view"] },
  };
};

const open = (route: string) => {
  h.route = route;
  return render(
    <HelmetProvider>
      <App />
    </HelmetProvider>
  );
};

beforeEach(() => {
  signedOut();
  // ScrollToTop scrolls on every route; jsdom has no scrolling.
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

describe("App routing: unknown URLs", () => {
  it("shows the 404 page for an unknown top-level URL", async () => {
    open("/no-such-page");

    expect(await screen.findByRole("heading", NOT_FOUND)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/login");
  });

  it("shows the 404 page, not sign-in, for an unknown URL under the signed-in area", async () => {
    open("/members/does-not-exist");

    expect(await screen.findByRole("heading", NOT_FOUND)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign-in page" })).not.toBeInTheDocument();
  });

  it("shows the 404 page to a signed-in user under the app area, with a way back to the dashboard", async () => {
    signedInAsManager();
    open("/members/does-not-exist");

    expect(await screen.findByRole("heading", NOT_FOUND)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByTestId("app-layout")).not.toBeInTheDocument();
  });

  it.each(["/login/extra", "/reset-password/abc", "/features/missing"])(
    "shows the 404 page under the public and auth pages (%s)",
    async (route) => {
      open(route);

      expect(await screen.findByRole("heading", NOT_FOUND)).toBeInTheDocument();
    }
  );
});

describe("App routing: known URLs still work", () => {
  it.each([
    ["/", "Landing home"],
    ["/features", "Landing features"],
    ["/login", "Sign-in page"],
    ["/signin", "Sign-in page"],
    ["/reset-password?token=abc", "Reset-password page"],
    ["/invite?token=abc", "Accept-invite page"],
    ["/services", "Landing features"],
  ])("signed out, %s opens its page", async (route, heading) => {
    open(route);

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.queryByRole("heading", NOT_FOUND)).not.toBeInTheDocument();
  });

  it("still sends a signed-out visitor from a protected page to sign-in", async () => {
    open("/members");

    expect(await screen.findByRole("heading", { level: 1, name: "Sign-in page" })).toBeInTheDocument();
  });

  it("opens a protected page for a signed-in user, inside the app layout", async () => {
    signedInAsManager();
    open("/members");

    expect(await screen.findByRole("heading", { level: 1, name: "Members page" })).toBeInTheDocument();
    expect(screen.getByTestId("app-layout")).toBeInTheDocument();
  });

  it("opens the member-app notice for a member", async () => {
    h.auth = { isAuthenticated: true, isLoading: false, user: { role: "MEMBER", permissions: ["self:service"] } };
    open("/member-app");

    expect(await screen.findByRole("heading", { level: 1, name: "Member-app notice" })).toBeInTheDocument();
  });
});
