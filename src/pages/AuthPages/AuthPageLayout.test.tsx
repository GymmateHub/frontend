import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import AuthLayout from "./AuthPageLayout";

vi.mock("../../components/common/ThemeTogglerTwo", () => ({ default: () => null }));
vi.mock("../../components/common/GridShape", () => ({ default: () => null }));

describe("AuthLayout", () => {
  it("grows with long forms instead of clipping the page at one screen height", () => {
    const { container } = render(
      <MemoryRouter>
        <AuthLayout>
          <p>form</p>
        </AuthLayout>
      </MemoryRouter>
    );
    expect(screen.getByText("form")).toBeInTheDocument();
    const row = container.querySelector(".lg\\:flex-row") as HTMLElement;
    expect(row.className).toContain("min-h-screen");
    expect(row.className).not.toMatch(/(^|\s)h-screen(\s|$)/);
  });

  it("keeps the brand panel pinned while the form scrolls", () => {
    const { container } = render(
      <MemoryRouter>
        <AuthLayout>
          <p>form</p>
        </AuthLayout>
      </MemoryRouter>
    );
    const brand = container.querySelector(".bg-brand-950") as HTMLElement;
    expect(brand.className).toContain("lg:sticky");
    expect(brand.className).toContain("lg:h-screen");
  });
});
