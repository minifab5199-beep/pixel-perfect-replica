import { beforeEach, describe, expect, it } from "vitest";

import { parse } from "@/lib/boss/ayra";
import { useBoss } from "@/lib/boss/store";
import { canOpen, modulesFor } from "@/lib/partners/rules";
import type { Partner } from "@/lib/partners/types";

const s = () => useBoss.getState();
const partner = (over: Partial<Partner> = {}): Partner => ({
  id: "p1",
  type: "franchise",
  name: "Vala Point Pune",
  contact: "Rohit",
  email: "",
  phone: "",
  region: "Pune",
  plan: "City",
  stage: "approval",
  checks: { identity: true, business: true, bank: true },
  joinedAt: "2030-01-01T00:00:00.000Z",
  sales: 0,
  customers: 0,
  earned: 0,
  wallet: 0,
  ...over,
});
const add = (p: Partner) => s().quiet((d) => void d.partners.partners.push(p));
const activation = () =>
  s().partnerAsk({
    type: "franchise",
    kind: "registration",
    title: "Activate Vala Point Pune",
    detail: "",
    effect: { type: "activate", partnerId: "p1" },
  });

beforeEach(() => s().reset());

describe("AYRA's approval routing for partners", () => {
  it("a critical approval goes to the Boss and nothing happens before he decides", () => {
    add(partner());
    activation();
    expect(s().partners.requests[0]?.status).toBe("boss");
    expect(s().approvals).toHaveLength(1);
    expect(s().partners.partners[0]?.stage).toBe("approval");
    // The partner desk cannot decide what was sent to the Boss.
    s().partnerDecide(s().partners.requests[0]?.id ?? "", "approved", "");
    expect(s().partners.partners[0]?.stage).toBe("approval");
  });

  it("the Boss's decision returns through AYRA to the dashboard that asked", () => {
    add(partner());
    activation();
    s().decide(s().approvals[0]?.id ?? "", "approved", "");
    expect(s().partners.partners[0]?.stage).toBe("active");
    expect(s().partners.requests[0]).toMatchObject({ status: "approved", by: "Boss" });
    expect(s().events[0]).toMatchObject({ actor: "AYRA", module: "partners", scope: "franchise" });
  });

  it("a rejection by the Boss also comes back, and the partner is not activated", () => {
    add(partner());
    activation();
    s().decide(s().approvals[0]?.id ?? "", "rejected", "Area already taken");
    expect(s().partners.partners[0]?.stage).toBe("rejected");
    expect(s().partners.requests[0]).toMatchObject({
      status: "rejected",
      note: "Area already taken",
    });
  });

  it("a small payout stays at the partner desk, a large one goes to the Boss", () => {
    const ask = (amount: number) =>
      s().partnerAsk({ type: "reseller", kind: "payout", title: "Pay out", detail: "", amount });
    ask(49999);
    expect(s().partners.requests[0]?.status).toBe("ayra");
    expect(s().approvals).toHaveLength(0);
    ask(50000);
    expect(s().partners.requests[0]?.status).toBe("boss");
    expect(s().approvals).toHaveLength(1);
  });

  it("a payout leaves the wallet only after it is approved", () => {
    add(partner({ type: "reseller", stage: "active", wallet: 9000 }));
    s().quiet((d) => {
      d.partners.items.push({
        id: "i1",
        type: "reseller",
        set: "payouts",
        title: "Payout",
        detail: "",
        status: "requested",
        amount: 4000,
        partnerId: "p1",
        at: "",
      });
    });
    s().partnerMove("i1", "paid");
    expect(s().partners.items[0]).toMatchObject({ status: "requested", wait: "paid" });
    expect(s().partners.partners[0]?.wallet).toBe(9000);
    s().partnerDecide(s().partners.requests[0]?.id ?? "", "approved", "");
    expect(s().partners.items[0]?.status).toBe("paid");
    expect(s().partners.partners[0]?.wallet).toBe(5000);
  });
});

describe("independent access", () => {
  it("a partner sees only their own dashboard and the shared pages", () => {
    expect(modulesFor("reseller").map((m) => m.id)).toEqual(["reseller", "hub"]);
    expect(canOpen("reseller", "franchise")).toBe(false);
    expect(canOpen("reseller", "partners")).toBe(false);
    expect(modulesFor("boss")).toHaveLength(8);
  });
});

describe("AYRA opens partner pages", () => {
  it("understands the dashboards by name", () => {
    expect(parse("open franchise dashboard", [])).toEqual({
      type: "open",
      view: "franchise",
    });
    expect(parse("open reseller pricing & discounts", [])).toEqual({
      type: "open",
      view: "reseller/pricing",
    });
  });
});
