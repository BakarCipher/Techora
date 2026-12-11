import { describe, it, expect } from "vitest";
import {
  accountCanAuthenticate,
  assertManageable,
  temporaryPasswordSchema,
  usernameSchema,
} from "../../src/lib/account-policy";
import { defaultRoleGrants, navigationGrants } from "../../src/lib/permissions";
describe("account access policy", () => {
  it("denies every disabled state even if the compatibility active flag is true", () => {
    for (const status of ["BLOCKED", "SUSPENDED", "PENDING"])
      expect(accountCanAuthenticate({ active: true, status })).toBe(false);
    expect(accountCanAuthenticate({ active: false, status: "ACTIVE" })).toBe(
      false,
    );
    expect(accountCanAuthenticate({ active: true, status: "ACTIVE" })).toBe(
      true,
    );
  });
  it("rejects expired temporary credentials at the exact expiration boundary", () => {
    const now = new Date("2026-11-06T00:00:00Z");
    expect(
      accountCanAuthenticate(
        { active: true, status: "ACTIVE", credentialExpiresAt: now },
        now,
      ),
    ).toBe(false);
    expect(
      accountCanAuthenticate(
        {
          active: true,
          status: "ACTIVE",
          credentialExpiresAt: new Date(now.getTime() + 1),
        },
        now,
      ),
    ).toBe(true);
  });
  it("protects self-access and Super Admin targets from staff", () => {
    expect(() =>
      assertManageable({ id: "a", role: "ADMIN" }, { id: "a", role: "ADMIN" }),
    ).toThrow(/own access/);
    expect(() =>
      assertManageable(
        { id: "staff", role: "STORE_MANAGER" },
        { id: "owner", role: "ADMIN" },
      ),
    ).toThrow(/Super Admin/);
  });
  it("normalizes usernames and enforces bcrypt byte limits", () => {
    expect(usernameSchema.parse(" Team_01 ")).toBe("team_01");
    expect(usernameSchema.safeParse("1invalid").success).toBe(false);
    expect(temporaryPasswordSchema.safeParse("é".repeat(37)).success).toBe(
      false,
    );
  });
  it("defines only Admin grants", () =>
    expect(Object.keys(defaultRoleGrants)).toEqual(["ADMIN"]));
  it("derives navigation only from current granular grants, ignoring stale broad grants", () => {
    expect(navigationGrants(["users", "products", "orders.view"])).toEqual([
      "orders.view",
      "orders",
    ]);
  });
});
