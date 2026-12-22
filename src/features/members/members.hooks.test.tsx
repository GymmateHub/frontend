import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ create: vi.fn(), inviteMember: vi.fn(), cancel: vi.fn() }));
vi.mock("./members.api", () => ({ membersAPI: api }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

import { useCreateMember, useInviteMember, memberKeys } from "./members.hooks";

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

const request = { gymId: "gym-1", email: "ada@example.com", firstName: "Ada", lastName: "Obi" };
const created = { id: "mem-9", ...request };

beforeEach(() => {
  vi.clearAllMocks();
  api.create.mockResolvedValue({ success: true, message: "", data: created });
  api.inviteMember.mockResolvedValue({
    success: true,
    message: "Login details sent to ada@example.com",
    data: { email: "ada@example.com", expiresAt: "2026-12-29T10:00:00Z" },
  });
});

describe("useCreateMember", () => {
  it("sends the new member's login details using the id the create call returned", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useCreateMember(), { wrapper });
    await result.current.mutateAsync({ ...request, sendLoginDetails: true });

    // The flag is the dashboard's, not the create API's.
    expect(api.create).toHaveBeenCalledWith(request);
    expect(api.inviteMember).toHaveBeenCalledWith("mem-9");
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ title: "Member added", description: "Login details sent to ada@example.com." })
    );
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("only creates the member when login details aren't wanted", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useCreateMember(), { wrapper });
    await result.current.mutateAsync({ ...request, sendLoginDetails: false });

    expect(api.inviteMember).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ title: "Member created successfully", description: "Ada Obi has been added." })
    );
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("keeps the member and says so when the login details can't be sent", async () => {
    api.inviteMember.mockRejectedValue(new Error("The member login details email is turned off for this organisation"));
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useCreateMember(), { wrapper });

    // Resolves: the member was created, whatever happened to the email.
    const outcome = await result.current.mutateAsync({ ...request, sendLoginDetails: true });

    expect(outcome.member).toEqual(created);
    expect(api.cancel).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memberKeys.lists() });
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Member added, but the login details weren't sent",
        description:
          "The member login details email is turned off for this organisation. Use Send login details to try again.",
        variant: "destructive",
      })
    );
    // One message for the outcome, not a success toast followed by an error.
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("doesn't double the full stop when the server message ends a sentence", async () => {
    api.inviteMember.mockRejectedValue(new Error("Account is not active."));
    const { wrapper } = setup();
    const { result } = renderHook(() => useCreateMember(), { wrapper });
    await result.current.mutateAsync({ ...request, sendLoginDetails: true });

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ description: "Account is not active. Use Send login details to try again." })
      )
    );
  });

  it("sends nothing when the member can't be created", async () => {
    api.create.mockRejectedValue(new Error("A member with this email already exists"));
    const { wrapper } = setup();
    const { result } = renderHook(() => useCreateMember(), { wrapper });

    await expect(result.current.mutateAsync({ ...request, sendLoginDetails: true })).rejects.toThrow();
    expect(api.inviteMember).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Error creating member",
        description: "A member with this email already exists",
        variant: "destructive",
      })
    );
  });
});

describe("useInviteMember", () => {
  it("sends the login details and confirms where they went", async () => {
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useInviteMember(), { wrapper });
    await result.current.mutateAsync("mem-9");

    expect(api.inviteMember).toHaveBeenCalledWith("mem-9");
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: "Login details sent to ada@example.com" }));
    // The list shows whether a temporary password is waiting.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: memberKeys.all });
  });

  it("shows the server's reason when they can't be sent", async () => {
    api.inviteMember.mockRejectedValue(
      new Error("Ada Obi already signed in to the app. They can use Forgot password? in the app.")
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useInviteMember(), { wrapper });

    await expect(result.current.mutateAsync("mem-9")).rejects.toThrow();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Error sending login details",
        description: "Ada Obi already signed in to the app. They can use Forgot password? in the app.",
        variant: "destructive",
      })
    );
  });
});
