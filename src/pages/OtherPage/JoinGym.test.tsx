import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import JoinGym from "./JoinGym";
import { renderWithProviders } from "../../test/utils";

// The 404 it falls back to reads the session.
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ isAuthenticated: false, isLoading: false, user: null }) }));

afterEach(() => vi.unstubAllEnvs());

const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/join/:code" element={<JoinGym />} />
    </Routes>,
    { route }
  );

function noAppLinks() {
  vi.stubEnv("VITE_MEMBER_APP_DOWNLOAD_URL", "");
  vi.stubEnv("VITE_MEMBER_APP_IOS_URL", "");
  vi.stubEnv("VITE_MEMBER_APP_ANDROID_URL", "");
}

describe("JoinGym (/join/:code)", () => {
  it("shows the code and the two steps, and stays out of search results", async () => {
    noAppLinks();
    renderAt("/join/gym-kink");

    expect(screen.getByRole("heading", { level: 1, name: "Join your gym on the GymMateHub app" })).toBeInTheDocument();
    expect(screen.getByText("gym-kink").tagName).toBe("CODE");
    const steps = screen.getAllByRole("listitem");
    expect(steps[0]).toHaveTextContent("Get the app");
    expect(steps[0]).toHaveTextContent("Find GymMateHub in the App Store or Google Play.");
    expect(steps[1]).toHaveTextContent("Open it, tap Join my gym and enter this code");
    await waitFor(() => expect(document.title).toBe("Join your gym | GymMateHub"));
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", expect.stringContaining("noindex"));
  });

  it("copies the code", async () => {
    noAppLinks();
    const user = userEvent.setup();
    renderAt("/join/gym-kink");

    await user.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await navigator.clipboard.readText()).toBe("gym-kink");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("shows the code in lower case, as the app expects it", () => {
    noAppLinks();
    renderAt("/join/GYM-KINK");
    expect(screen.getByText("gym-kink")).toBeInTheDocument();
  });

  it("links one download link for every phone when it's set", () => {
    vi.stubEnv("VITE_MEMBER_APP_DOWNLOAD_URL", "https://go.example.com/gymmatehub");
    vi.stubEnv("VITE_MEMBER_APP_IOS_URL", "https://apps.apple.com/app/id1");
    renderAt("/join/gym-kink");

    expect(screen.getByRole("link", { name: "Get the GymMateHub app" })).toHaveAttribute(
      "href",
      "https://go.example.com/gymmatehub"
    );
    expect(screen.queryByRole("link", { name: "App Store" })).not.toBeInTheDocument();
  });

  it("links the store pages that are set", () => {
    noAppLinks();
    vi.stubEnv("VITE_MEMBER_APP_ANDROID_URL", "https://play.google.com/store/apps/details?id=com.gymmatehub.member");
    renderAt("/join/gym-kink");

    expect(screen.getByRole("link", { name: "Google Play" })).toHaveAttribute(
      "href",
      "https://play.google.com/store/apps/details?id=com.gymmatehub.member"
    );
    expect(screen.queryByRole("link", { name: "App Store" })).not.toBeInTheDocument();
  });

  it("is a 404 for anything that isn't a join code, so a link can't put text on the page", () => {
    renderAt("/join/You%20won%20a%20prize");
    expect(screen.getByRole("heading", { level: 1, name: "We couldn't find that page" })).toBeInTheDocument();
    expect(screen.queryByText(/join your gym/i)).not.toBeInTheDocument();
  });
});
