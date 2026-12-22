import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ quickSale: vi.fn() }));
vi.mock("./pos.api", () => ({ posAPI: api }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/utils/currency", () => ({ useCurrency: () => ({ format: (n: number) => `₦${n.toLocaleString()}` }) }));

import { useQuickSale } from "./pos.hooks";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("useQuickSale", () => {
  it("announces the sale total in the gym's currency, not a hard-coded dollar sign", async () => {
    api.quickSale.mockResolvedValue({ data: { saleNumber: "POS-1", totalAmount: 5000 } });
    const { result } = renderHook(() => useQuickSale(), { wrapper });
    await result.current.mutateAsync({} as never);

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Sale POS-1 for ₦5,000 processed successfully." }))
    );
  });

  it("surfaces the server's reason when a sale fails", async () => {
    api.quickSale.mockRejectedValue(new Error("Insufficient stock"));
    const { result } = renderHook(() => useQuickSale(), { wrapper });
    await expect(result.current.mutateAsync({} as never)).rejects.toThrow();

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive", description: "Insufficient stock" })));
  });
});
