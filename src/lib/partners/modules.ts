import affiliateIcon from "@/assets/icon-affiliate.webp.asset.json";
import commonIcon from "@/assets/icon-common.webp.asset.json";
import distributorIcon from "@/assets/icon-distributor.webp.asset.json";
import franchiseIcon from "@/assets/icon-franchise.webp.asset.json";
import influencerIcon from "@/assets/icon-influencer.webp.asset.json";
import partnersIcon from "@/assets/icon-partners.webp.asset.json";
import referralIcon from "@/assets/icon-referral.webp.asset.json";
import resellerIcon from "@/assets/icon-reseller.webp.asset.json";

import type { PartnerType } from "./types";

/** What a page is made of. Every dashboard is built from the same few blocks. */
export type Block =
  | { kind: "overview" }
  | { kind: "directory" }
  | { kind: "apply" }
  | { kind: "verify" }
  | { kind: "requests"; only?: "registration"; rules?: boolean }
  | { kind: "set"; set: string; title?: string }
  | { kind: "wallets" }
  | { kind: "coverage" }
  | { kind: "analytics" }
  | { kind: "activity" }
  | { kind: "audit" }
  | { kind: "notifications" }
  | { kind: "reports" };

export type PartnerPage = { id: string; name: string; blocks: Block[] };

export type PartnerModule = {
  id: string;
  n: string;
  name: string;
  short: string;
  icon: string;
  words: string[];
  subs: PartnerPage[];
  /** The one partner type this dashboard belongs to; missing for the shared modules. */
  type?: PartnerType;
};

const page = (id: string, name: string, ...blocks: Block[]): PartnerPage => ({ id, name, blocks });
const set = (id: string, title?: string): Block => ({
  kind: "set",
  set: id,
  ...(title ? { title } : {}),
});
const overview = page("overview", "Overview", { kind: "overview" });
const registration = page(
  "registration",
  "Registration & Approvals",
  { kind: "apply" },
  { kind: "requests" },
);

export const PARTNER_HOME = "partners/overview";

export const PARTNER_MODULES: PartnerModule[] = [
  {
    id: "partners",
    n: "01",
    name: "Master Partner Management",
    short: "Partners",
    icon: partnersIcon.url,
    words: ["partner"],
    subs: [
      page("overview", "Partner Overview", { kind: "overview" }),
      page("all", "All Partners", { kind: "directory" }),
      page("registration", "Partner Registration", { kind: "apply" }),
      page("verification", "Verification", { kind: "verify" }),
      page("approvals", "Approval Center", { kind: "requests", only: "registration" }),
      page("agreements", "Agreements", { kind: "coverage" }),
      page("activities", "Partner Activities", { kind: "activity" }),
      page("performance", "Performance Analytics", { kind: "analytics" }),
    ],
  },
  {
    id: "franchise",
    type: "franchise",
    n: "02",
    name: "Franchise Dashboard",
    short: "Franchise",
    icon: franchiseIcon.url,
    words: ["franchise", "branch"],
    subs: [
      page("overview", "Franchise Overview", { kind: "overview" }),
      page("applications", "Applications & Approvals", { kind: "apply" }, { kind: "requests" }),
      page("plans", "Plans & Agreements", set("plans"), set("agreements")),
      page("territory", "Territory & Branches", set("territories"), set("branches")),
      page("sales", "Customers & Sales", set("customers"), set("orders", "Sales")),
      page("finance", "Finance & Licenses", set("payments"), set("licenses")),
      page("team", "Team & Performance", set("team"), { kind: "analytics" }),
    ],
  },
  {
    id: "reseller",
    type: "reseller",
    n: "03",
    name: "Reseller Dashboard",
    short: "Reseller",
    icon: resellerIcon.url,
    words: ["reseller"],
    subs: [
      page("overview", "Reseller Overview", { kind: "overview" }),
      registration,
      page("plans", "Plans & Products", set("plans"), set("products")),
      page("pricing", "Pricing & Discounts", set("pricing")),
      page("leads", "Leads & Customers", set("leads"), set("customers")),
      page("orders", "Orders & Deployment", set("orders"), set("deployments")),
      page("commissions", "Commissions & Wallet", { kind: "wallets" }, set("commissions")),
      page("payouts", "Payouts & Analytics", set("payouts"), { kind: "analytics" }),
    ],
  },
  {
    id: "affiliate",
    type: "affiliate",
    n: "04",
    name: "Affiliate Dashboard",
    short: "Affiliate",
    icon: affiliateIcon.url,
    words: ["affiliate"],
    subs: [
      overview,
      registration,
      page("campaigns", "Campaigns", set("campaigns")),
      page("links", "Referral Links", set("links")),
      page("leads", "Leads & Conversions", set("leads"), set("conversions")),
      page("commissions", "Commissions & Payouts", set("commissions"), set("payouts")),
      page("analytics", "Analytics", { kind: "analytics" }),
    ],
  },
  {
    id: "distributor",
    type: "distributor",
    n: "05",
    name: "Distributor Dashboard",
    short: "Distributor",
    icon: distributorIcon.url,
    words: ["distributor", "distribution", "inventory"],
    subs: [
      overview,
      registration,
      page("territories", "Territories", set("territories")),
      page("network", "Distribution Network", set("network")),
      page("products", "Products & Inventory", set("products"), set("inventory")),
      page("orders", "Orders & Finance", set("orders"), set("payments")),
      page("performance", "Performance", { kind: "analytics" }),
    ],
  },
  {
    id: "influencer",
    type: "influencer",
    n: "06",
    name: "Influencer Dashboard",
    short: "Influencer",
    icon: influencerIcon.url,
    words: ["influencer", "creator"],
    subs: [
      overview,
      registration,
      page("profile", "Profile & Social Accounts", set("socials")),
      page("campaigns", "Campaigns", set("campaigns")),
      page("content", "Content Management", set("content")),
      page("tracking", "Tracking & Rewards", set("conversions", "Tracking"), set("rewards")),
      page("analytics", "Analytics", { kind: "analytics" }),
    ],
  },
  {
    id: "referral",
    type: "referral",
    n: "07",
    name: "Referral Dashboard",
    short: "Referral",
    icon: referralIcon.url,
    words: ["referral"],
    subs: [
      overview,
      registration,
      page("links", "Referral Links", set("links")),
      page("referrals", "Customer Referrals", set("referrals")),
      page("conversions", "Conversion Tracking", set("conversions")),
      page("rewards", "Rewards & Wallet", { kind: "wallets" }, set("rewards")),
      page("payouts", "Payouts & Analytics", set("payouts"), { kind: "analytics" }),
    ],
  },
  {
    id: "hub",
    n: "08",
    name: "Common Management",
    short: "Common",
    icon: commonIcon.url,
    words: ["commission", "wallet", "payout", "agreement", "support", "notification"],
    subs: [
      page("approvals", "Universal Approval Center", { kind: "requests", rules: true }),
      page("agreements", "Agreement Management", set("agreements")),
      page("commissions", "Commission Management", set("commissions")),
      page("wallet", "Wallet & Payments", { kind: "wallets" }, set("payouts")),
      page("notifications", "Notifications", { kind: "notifications" }),
      page("support", "Support Center", set("tickets")),
      page("reports", "Reports & Analytics", { kind: "reports" }, { kind: "analytics" }),
      page("audit", "Activity & Audit History", { kind: "audit" }),
    ],
  },
];

export const TYPES: { id: PartnerType; name: string; module: PartnerModule }[] =
  PARTNER_MODULES.flatMap((m) => (m.type ? [{ id: m.type, name: m.short, module: m }] : []));

export const typeName = (t: string) => TYPES.find((x) => x.id === t)?.name ?? "Partner";

/** Every kind of record a partner type keeps, across its own pages and the shared ones. */
export function setsOf(type: PartnerType): string[] {
  const own = PARTNER_MODULES.filter((m) => m.type === type || m.id === "hub").flatMap((m) =>
    m.subs.flatMap((p) => p.blocks.flatMap((b) => (b.kind === "set" ? [b.set] : []))),
  );
  return [...new Set(own)];
}
