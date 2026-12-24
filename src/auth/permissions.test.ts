import { describe, expect, it } from "vitest";
import { canAccess, canEditBranding, canListInDirectory, canSeeJoinCode, homeFor, type AccessSubject } from "./permissions";

const owner: AccessSubject = {
  permissions: ["org:view", "org:manage", "org:billing", "staff:view", "staff:invite", "members:view", "members:manage",
    "plans:manage", "classes:manage", "bookings:manage", "leads:manage", "pos:operate", "inventory:manage",
    "analytics:view", "notifications:view", "notifications:manage"],
};
const staff: AccessSubject = {
  permissions: ["org:view", "members:view", "members:manage", "leads:manage", "pos:operate", "inventory:manage",
    "classes:view", "bookings:manage", "notifications:view"],
};
const trainer: AccessSubject = {
  permissions: ["org:view", "members:view", "classes:view", "classes:teach", "challenges:manage", "health:manage", "notifications:view"],
};
const member: AccessSubject = { permissions: ["self:service", "plans:view", "classes:view"] };
const superAdmin: AccessSubject = { permissions: [...owner.permissions!, "platform:admin"] };

describe("canAccess", () => {
  it("opens screens from permissions", () => {
    expect(canAccess(owner, "/billing")).toBe(true);
    expect(canAccess(owner, "/team")).toBe(true);
    expect(canAccess(staff, "/leads")).toBe(true);
    expect(canAccess(staff, "/billing")).toBe(false);
    expect(canAccess(staff, "/plans")).toBe(false);
    expect(canAccess(trainer, "/challenges")).toBe(true);
    expect(canAccess(trainer, "/reviews")).toBe(true);
    expect(canAccess(staff, "/reviews")).toBe(true);
    expect(canAccess(member, "/reviews")).toBe(false);
    expect(canAccess(trainer, "/my-classes")).toBe(true);
    expect(canAccess(trainer, "/class-check-in/s-1")).toBe(true);
    expect(canAccess(trainer, "/calendar")).toBe(true);
    expect(canAccess(owner, "/my-classes")).toBe(false);
    expect(canAccess(trainer, "/leads")).toBe(false);
    expect(canAccess(member, "/members")).toBe(false);
    expect(canAccess(member, "/member-app")).toBe(true);
  });

  it("keeps the Messages (campaigns) screen to people who can send them", () => {
    expect(canAccess(owner, "/messages")).toBe(true);
    expect(canAccess(staff, "/messages")).toBe(false);
    expect(canAccess(trainer, "/messages")).toBe(false);
    expect(canAccess(member, "/messages")).toBe(false);
    // everyone with notifications:view still has the notifications inbox
    expect(canAccess(staff, "/notifications")).toBe(true);
    expect(canAccess(trainer, "/notifications")).toBe(true);
  });

  it("inherits rules for sub-paths", () => {
    expect(canAccess(staff, "/members/123")).toBe(true);
    expect(canAccess(trainer, "/inventory/abc")).toBe(false);
  });

  it("denies everything until permissions are loaded", () => {
    expect(canAccess({ role: "GYM_OWNER" }, "/dashboard")).toBe(false);
  });

  it("denies unmapped routes by default (fail-closed)", () => {
    expect(canAccess(owner, "/unmapped-route")).toBe(false);
    expect(canAccess(superAdmin, "/unmapped-route")).toBe(false);
    expect(canAccess(member, "/membership-plans")).toBe(false);
  });

  it("keeps a platform admin on platform screens until they act as an organisation", () => {
    expect(canAccess(superAdmin, "/tenant-management")).toBe(true);
    expect(canAccess(superAdmin, "/message-templates")).toBe(true);
    expect(canAccess(owner, "/message-templates")).toBe(true);
    expect(canAccess(staff, "/message-templates")).toBe(false);
    expect(canAccess(superAdmin, "/members")).toBe(false);
    const acting = { ...superAdmin, actingOrg: { id: "org-1", name: "Iron Peak" } };
    expect(canAccess(acting, "/members")).toBe(true);
  });
});

describe("canEditBranding", () => {
  it("needs org:manage", () => {
    expect(canEditBranding(owner)).toBe(true);
    expect(canEditBranding(staff)).toBe(false);
    expect(canEditBranding(trainer)).toBe(false);
    expect(canEditBranding(member)).toBe(false);
    expect(canEditBranding(null)).toBe(false);
  });

  it("lets a platform admin edit branding only while acting inside an organisation", () => {
    expect(canEditBranding(superAdmin)).toBe(false);
    expect(canEditBranding({ ...superAdmin, actingOrg: { id: "org-1", name: "Iron Peak" } })).toBe(true);
  });
});

describe("canListInDirectory", () => {
  it("is for owners: managing the organisation isn't enough", () => {
    expect(canListInDirectory(owner)).toBe(true);
    expect(canListInDirectory({ permissions: ["org:view", "org:manage"] })).toBe(false);
    expect(canListInDirectory(staff)).toBe(false);
    expect(canListInDirectory(null)).toBe(false);
  });

  it("lets a platform admin only while acting inside an organisation", () => {
    expect(canListInDirectory(superAdmin)).toBe(false);
    expect(canListInDirectory({ ...superAdmin, actingOrg: { id: "org-1", name: "Iron Peak" } })).toBe(true);
  });
});

describe("canSeeJoinCode", () => {
  it("needs org:view, which every staff role has", () => {
    expect(canSeeJoinCode(owner)).toBe(true);
    expect(canSeeJoinCode(staff)).toBe(true);
    expect(canSeeJoinCode(trainer)).toBe(true);
    expect(canSeeJoinCode(member)).toBe(false);
    expect(canSeeJoinCode(null)).toBe(false);
  });

  it("gives a platform admin a join code only while acting inside an organisation", () => {
    expect(canSeeJoinCode(superAdmin)).toBe(false);
    expect(canSeeJoinCode({ ...superAdmin, actingOrg: { id: "org-1", name: "Iron Peak" } })).toBe(true);
  });
});

describe("homeFor", () => {
  it("lands each kind of user on their home screen", () => {
    expect(homeFor(owner)).toBe("/dashboard");
    expect(homeFor(member)).toBe("/member-app");
    expect(homeFor(superAdmin)).toBe("/admin-dashboard");
    expect(homeFor({ ...superAdmin, actingOrg: { id: "o", name: "O" } })).toBe("/dashboard");
  });
});
