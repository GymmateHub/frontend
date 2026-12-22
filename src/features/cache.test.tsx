import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/axios", () => ({ default: http, tokenStorage: {}, waitForPendingRefresh: vi.fn() }));
vi.mock("@/auth/auth.store", () => ({ useAuth: () => ({ user: { permissions: ["analytics:view"] } }) }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  hasPermission: () => true,
}));

import { myProfileOptions, useMyProfile } from "./users/users.hooks";
import { useMyGyms, useGyms } from "./gyms/gyms.hooks";
import { useMemberStats, toMemberStats } from "./members/members.hooks";
import { useClassStats, toClassStats } from "./classes/classes.hooks";
import { useAllGymsAnalytics } from "./analytics/analytics.hooks";
import { useEquipmentByOrganisation, useEquipmentStats, toEquipmentStats } from "./equipment/equipment.hooks";

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } } });
const wrapperFor = (client: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const callsTo = (fragment: string) => http.get.mock.calls.filter(([url]) => String(url).includes(fragment)).length;

const analytics = {
  totalMembers: 120, activeMembers: 80, newMembersThisMonth: 9, monthlyRevenue: 900, growthRate: 4.5,
  memberRetentionRate: 88, classesThisMonth: 14, averageAttendance: 61, topClasses: [{ name: "Spin", attendance: 20 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  http.get.mockImplementation(async (url: string) => {
    if (url.includes("/users/me")) return { data: { data: { id: "u1", firstName: "Ada", permissions: ["members:view"] } } };
    if (url.includes("/gyms/my-gyms")) return { data: { data: [{ id: "g1", name: "Gym" }] } };
    if (url.includes("/gyms/analytics")) return { data: { data: analytics } };
    if (url.includes("/equipment")) return { data: { data: [{ id: "e1", status: "OPERATIONAL" }, { id: "e2", status: "BROKEN" }] } };
    throw new Error("unexpected " + url);
  });
});

describe("/users/me is requested once", () => {
  it("shares one request between the auth bootstrap (fetchQuery) and the profile screens", async () => {
    const client = newClient();
    // The auth effect runs several times per load (mount, user restored, StrictMode)...
    const bootstrap = Promise.all([1, 2, 3].map(() => client.fetchQuery(myProfileOptions)));
    // ...while the profile cards mount at the same time.
    const { result } = renderHook(() => [useMyProfile(), useMyProfile()], { wrapper: wrapperFor(client) });
    await bootstrap;
    await waitFor(() => expect(result.current[0].data?.id).toBe("u1"));

    expect(callsTo("/users/me")).toBe(1);
  });

  it("reuses the cached profile when asked again within a minute", async () => {
    const client = newClient();
    await client.fetchQuery(myProfileOptions);
    await client.fetchQuery(myProfileOptions);
    expect(callsTo("/users/me")).toBe(1);
  });
});

describe("one request per resource", () => {
  it("useGyms and useMyGyms share the gym list", async () => {
    const client = newClient();
    const { result } = renderHook(() => [useGyms(), useMyGyms()], { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current[0].data && result.current[1].data).toBeTruthy());
    expect(callsTo("/gyms/my-gyms")).toBe(1);
  });

  it("member stats, class stats and analytics share one analytics request", async () => {
    const client = newClient();
    const { result } = renderHook(() => [useMemberStats(), useClassStats(), useAllGymsAnalytics()], {
      wrapper: wrapperFor(client),
    });
    await waitFor(() => expect(result.current.every((q) => q.data)).toBe(true));

    expect(callsTo("/gyms/analytics")).toBe(1);
    expect(result.current[0].data).toEqual(toMemberStats(analytics as never));
    expect(result.current[1].data).toEqual(toClassStats(analytics as never));
  });

  it("equipment stats are derived from the equipment list, not a second request", async () => {
    const client = newClient();
    const { result } = renderHook(() => [useEquipmentByOrganisation(), useEquipmentStats()], { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current[1].data).toBeTruthy());

    expect(callsTo("/equipment")).toBe(1);
    expect(result.current[1].data).toMatchObject({ totalEquipment: 2, operational: 1, outOfOrder: 1 });
  });
});

describe("stat transforms", () => {
  it("toMemberStats formats growth and zero-fills missing numbers", () => {
    expect(toMemberStats({ ...analytics, growthRate: -2 } as never).totalMembersChange).toBe("-2.0%");
    expect(toMemberStats({} as never)).toMatchObject({ totalMembers: 0, monthlyRevenue: 0, totalMembersChange: "+0%" });
  });
  it("toClassStats picks the top class", () => {
    expect(toClassStats(analytics as never).popularTime).toBe("Spin");
    expect(toClassStats({} as never).popularTime).toBe("N/A");
  });
  it("toEquipmentStats tolerates an empty or missing list", () => {
    expect(toEquipmentStats(undefined).totalEquipment).toBe(0);
    expect(toEquipmentStats([]).operational).toBe(0);
  });
});
