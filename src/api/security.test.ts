import { beforeEach, describe, expect, it } from "vitest";
import { sanitizeExternalUrl } from "../utils/url";
import { tokenStorage } from "./axios";
import { escapeCsvCell } from "../pages/app/ReportsPage";

describe("Frontend Security Remediation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("rejects dangerous URI schemes in sanitizeExternalUrl", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeExternalUrl("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeExternalUrl("https://billing.stripe.com/invoice/123")).toBe(
      "https://billing.stripe.com/invoice/123"
    );
    expect(sanitizeExternalUrl("http://insecure.example.com/logo.png")).toBeNull();
    expect(
      sanitizeExternalUrl("blob:https://app.gymmatehub.com/1234", { allowBlob: true })
    ).toBe("blob:https://app.gymmatehub.com/1234");
  });

  it("clears user and gym context along with tokens in tokenStorage.clearAll", () => {
    localStorage.setItem("gymmate_access_token", "access");
    localStorage.setItem("gymmate_refresh_token", "refresh");
    localStorage.setItem("gymmate_current_gym", "gym-1");
    localStorage.setItem("gymmate_user", JSON.stringify({ userId: "u-1" }));

    tokenStorage.clearAll();

    expect(localStorage.getItem("gymmate_access_token")).toBeNull();
    expect(localStorage.getItem("gymmate_refresh_token")).toBeNull();
    expect(localStorage.getItem("gymmate_current_gym")).toBeNull();
    expect(localStorage.getItem("gymmate_user")).toBeNull();
  });

  it("neutralizes spreadsheet formula prefixes in exported CSV cells", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(escapeCsvCell("+1+2")).toBe(`"'+1+2"`);
    expect(escapeCsvCell("-1")).toBe(`"'-1"`);
    expect(escapeCsvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(escapeCsvCell("Total Revenue")).toBe(`"Total Revenue"`);
  });
});
