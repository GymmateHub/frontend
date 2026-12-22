import { afterEach, describe, expect, it, vi } from "vitest";
import axios, { type AxiosAdapter, type AxiosResponse } from "axios";
import apiClient, { tokenStorage, NETWORK_ERROR_MESSAGE } from "./axios";

const reject = (status: number, data: unknown): AxiosAdapter => (config) =>
  Promise.reject(
    Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true,
      config,
      response: { status, data, headers: {}, config, statusText: "" } as AxiosResponse,
    })
  );

const original = apiClient.defaults.adapter;
const originalGlobal = axios.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = original;
  axios.defaults.adapter = originalGlobal;
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("apiClient error handling", () => {
  it("replaces axios' generic message with the API's message", async () => {
    apiClient.defaults.adapter = reject(400, { success: false, message: "Gym ID is required" });
    await expect(apiClient.post("/members", {})).rejects.toThrow("Gym ID is required");
  });

  it("keeps axios' message when the API sends none", async () => {
    apiClient.defaults.adapter = reject(500, {});
    await expect(apiClient.post("/members", {})).rejects.toThrow("Request failed with status code 500");
  });

  it("does not treat a wrong current password (400) as an expired session", async () => {
    localStorage.setItem("gymmate_refresh_token", "r");
    apiClient.defaults.adapter = reject(400, { success: false, message: "Current password is incorrect" });
    await expect(apiClient.post("/auth/change-password", {})).rejects.toThrow("Current password is incorrect");
    expect(localStorage.getItem("gymmate_refresh_token")).toBe("r");
  });
});

describe("apiClient request headers", () => {
  it("sends the bearer token and the current gym", async () => {
    tokenStorage.setAccessToken("tok");
    tokenStorage.setCurrentGym("gym-9");
    let seen: Record<string, unknown> = {};
    apiClient.defaults.adapter = (config) => {
      seen = config.headers.toJSON();
      return Promise.resolve({ status: 200, data: {}, headers: {}, config, statusText: "OK" });
    };
    await apiClient.get("/anything");
    expect(seen.Authorization).toBe("Bearer tok");
    expect(seen["X-Gym-Id"]).toBe("gym-9");
  });
});

describe("apiClient expired sessions", () => {
  // jsdom can't navigate, so stand in for window.location and read back the redirect.
  const stubLocation = (pathname: string) => {
    const location = { pathname, href: `http://localhost${pathname}` };
    vi.stubGlobal("location", location);
    return location;
  };

  it("sends the user to the 401 page, remembering the page, when the token can't be renewed", async () => {
    tokenStorage.setAccessToken("old");
    tokenStorage.setRefreshToken("revoked");
    const location = stubLocation("/members");
    apiClient.defaults.adapter = reject(401, { success: false, message: "Token expired" });
    // The refresh call goes through the global axios instance.
    axios.defaults.adapter = reject(401, { success: false, message: "Invalid refresh token" });

    await expect(apiClient.get("/members")).rejects.toThrow();

    expect(location.href).toBe("/session-expired?from=%2Fmembers");
    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
  });

  it("still sends a request with no refresh token to sign-in", async () => {
    tokenStorage.setAccessToken("old");
    const location = stubLocation("/members");
    apiClient.defaults.adapter = reject(401, { success: false, message: "Token expired" });

    await expect(apiClient.get("/members")).rejects.toThrow();

    expect(location.href).toBe("/login");
  });
});

describe("apiClient network failures", () => {
  it("replaces a bare 'Network Error' (offline, or a gateway page without CORS) with a sentence a person can act on", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(
        Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK", config })
      );
    await expect(apiClient.post("/auth/register/owner", {})).rejects.toThrow(NETWORK_ERROR_MESSAGE);
  });

  it("does the same for 502/503/504 responses with no JSON message", async () => {
    for (const status of [502, 503, 504]) {
      apiClient.defaults.adapter = reject(status, "error code: " + status);
      await expect(apiClient.get("/anything")).rejects.toThrow(NETWORK_ERROR_MESSAGE);
    }
  });

  it("leaves cancelled requests alone", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error("canceled"), { isAxiosError: true, code: "ERR_CANCELED", config }));
    await expect(apiClient.get("/anything")).rejects.toThrow("canceled");
  });
});
