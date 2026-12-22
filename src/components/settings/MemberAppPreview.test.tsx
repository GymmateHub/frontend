import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import MemberAppPreview, { type MemberAppPreviewProps } from "./MemberAppPreview";

const props = (overrides: Partial<MemberAppPreviewProps> = {}): MemberAppPreviewProps => ({
  brandName: "Iron Temple",
  logoUrl: null,
  primaryColor: "#465FFF",
  secondaryColor: "#1D3557",
  ...overrides,
});

describe("MemberAppPreview", () => {
  it("fills the header, membership card and button with the exact primary colour", () => {
    render(<MemberAppPreview {...props({ primaryColor: "#2A9D8F" })} />);

    for (const id of ["preview-header", "preview-card", "preview-button"]) {
      expect(screen.getByTestId(id)).toHaveStyle({ backgroundColor: "#2A9D8F" });
    }
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
    expect(screen.getByText("Book a class")).toBeInTheDocument();
  });

  it("uses white text on a dark fill and near-black text on a light one", () => {
    const { rerender } = render(<MemberAppPreview {...props({ primaryColor: "#1D3557" })} />);
    expect(screen.getByTestId("preview-button")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByTestId("preview-header")).toHaveStyle({ color: "#FFFFFF" });

    rerender(<MemberAppPreview {...props({ primaryColor: "#FFD600" })} />);
    expect(screen.getByTestId("preview-button")).toHaveStyle({ color: "#0C111D" });
    expect(screen.getByTestId("preview-card")).toHaveStyle({ color: "#0C111D" });
  });

  it("draws ribbons in lighter and darker shades of the primary colour", () => {
    render(<MemberAppPreview {...props({ primaryColor: "#808080" })} />);
    const fills = Array.from(screen.getByTestId("preview-ribbons").querySelectorAll("polygon")).map((p) =>
      p.getAttribute("fill")
    );
    expect(fills).toContain("#8F8F8F"); // 12% lighter
    expect(fills).toContain("#6E6E6E"); // 14% darker
  });

  it("shows the brand's initials in a tile when there's no logo", () => {
    render(<MemberAppPreview {...props()} />);
    expect(screen.getByTestId("preview-initials")).toHaveTextContent("IT");
    expect(screen.getByText("Iron Temple")).toBeInTheDocument();
    expect(screen.queryByTestId("preview-logo")).not.toBeInTheDocument();
  });

  it("shows the logo, and falls back to initials when it can't load", () => {
    render(<MemberAppPreview {...props({ logoUrl: "https://cdn.example.com/logo.png" })} />);
    const logo = screen.getByTestId("preview-logo");
    expect(logo).toHaveAttribute("src", "https://cdn.example.com/logo.png");

    fireEvent.error(logo);
    expect(screen.queryByTestId("preview-logo")).not.toBeInTheDocument();
    expect(screen.getByTestId("preview-initials")).toHaveTextContent("IT");
  });

  it("shows the gym's contact details only when there are some", () => {
    const { rerender } = render(<MemberAppPreview {...props()} />);
    expect(screen.queryByText("Contact your gym")).not.toBeInTheDocument();

    rerender(<MemberAppPreview {...props({ supportEmail: "help@irontemple.example.com", supportPhone: "+234 800" })} />);
    expect(screen.getByText("Contact your gym")).toBeInTheDocument();
    expect(screen.getByText("help@irontemple.example.com")).toBeInTheDocument();
    expect(screen.getByText("+234 800")).toBeInTheDocument();
  });

  it("is one labelled image to assistive tech, not a set of fake buttons", () => {
    render(<MemberAppPreview {...props()} />);
    expect(screen.getByRole("figure", { name: "Member app preview for Iron Temple" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
