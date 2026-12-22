import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { makeGym } from "@/test/utils";

const client = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock("@/api/axios", () => ({ default: client }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

import { gymKeys, useUpdateGymGallery } from "./gyms.hooks";
import type { GymResponse } from "./gyms.api";

const photos = ["https://cdn.example.com/1.jpg", "https://cdn.example.com/2.jpg"];
const gym = (overrides = {}) => makeGym(overrides) as unknown as GymResponse;

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, ...renderHook(() => useUpdateGymGallery(), { wrapper }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  client.put.mockResolvedValue({ data: { success: true, message: "ok", data: gym({ galleryUrls: photos }) } });
});

describe("useUpdateGymGallery", () => {
  it("replaces the whole list with PUT /gyms/{id}/gallery", async () => {
    const { result } = setup();
    await result.current.mutateAsync({ id: "gym-1", galleryUrls: photos });

    expect(client.put).toHaveBeenCalledWith("/gyms/gym-1/gallery", { galleryUrls: photos });
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Gallery saved" })));
  });

  it("puts the saved gallery into the gym list Settings reads, leaving other gyms alone", async () => {
    const { queryClient, result } = setup();
    const other = gym({ id: "gym-2", name: "Other", galleryUrls: [] });
    queryClient.setQueryData(gymKeys.myGyms(), [gym({ galleryUrls: [] }), other]);

    await result.current.mutateAsync({ id: "gym-1", galleryUrls: photos });

    const gyms = queryClient.getQueryData<GymResponse[]>(gymKeys.myGyms());
    expect(gyms?.[0].galleryUrls).toEqual(photos);
    expect(gyms?.[1]).toBe(other);
    expect(queryClient.getQueryState(gymKeys.myGyms())?.isInvalidated).toBe(true);
  });

  it("shows the server's message when the save is rejected", async () => {
    client.put.mockRejectedValue(new Error("Gallery can have at most 12 photos"));
    const { result } = setup();

    await expect(result.current.mutateAsync({ id: "gym-1", galleryUrls: photos })).rejects.toThrow();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Error saving gallery",
        description: "Gallery can have at most 12 photos",
        variant: "destructive",
      })
    );
  });
});
