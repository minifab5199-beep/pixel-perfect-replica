import type { RequestKind } from "./types";

export type Tone = "plain" | "mint" | "lime" | "red" | "iris";
export type Step = { id: string; name: string; tone: Tone; verb?: string };

/** A kind of record. Its steps run in order; `alt` is the way out (lost, cancelled, paused). */
export type SetDef = {
  id: string;
  title: string;
  noun: string;
  what: string;
  about: string;
  steps: Step[];
  alt?: Step;
  amount?: { label: string; unit: "money" | "count" | "percent" };
  /** Moving a record into this step needs a decision first. */
  gate?: { step: string; kind: RequestKind };
  /** Reaching this step adds the amount to the partner's wallet. */
  credit?: string;
  /** Reaching this step takes the amount out of the partner's wallet. */
  debit?: string;
  /** The way out is still open after the last step, such as a signed agreement that expires. */
  late?: boolean;
};

const s = (id: string, name: string, tone: Tone, verb?: string): Step => ({
  id,
  name,
  tone,
  ...(verb ? { verb } : {}),
});
const money = (label: string) => ({ label, unit: "money" as const });
const count = (label: string) => ({ label, unit: "count" as const });

const LIST: SetDef[] = [
  {
    id: "plans",
    late: true,
    title: "Plans",
    noun: "plan",
    what: "Plan name",
    about: "What it includes",
    steps: [s("draft", "Draft", "plain"), s("live", "Live", "mint", "Make live")],
    alt: s("retired", "Retired", "plain", "Retire"),
    amount: money("Fee"),
  },
  {
    id: "agreements",
    late: true,
    title: "Agreements",
    noun: "agreement",
    what: "Agreement",
    about: "Term and main conditions",
    steps: [
      s("draft", "Draft", "plain"),
      s("sent", "Sent to sign", "lime", "Send to sign"),
      s("signed", "Signed", "mint", "Mark signed"),
    ],
    alt: s("expired", "Expired", "red", "Mark expired"),
    gate: { step: "sent", kind: "agreement" },
  },
  {
    id: "territories",
    title: "Territories",
    noun: "territory",
    what: "Area",
    about: "Cities or pin codes covered",
    steps: [s("open", "Open", "plain"), s("assigned", "Assigned", "mint", "Assign")],
    alt: s("reserved", "Reserved", "iris", "Reserve"),
    gate: { step: "assigned", kind: "territory" },
  },
  {
    id: "branches",
    late: true,
    title: "Branches",
    noun: "branch",
    what: "Branch name",
    about: "Address",
    steps: [s("setup", "Setting up", "lime"), s("open", "Open", "mint", "Mark open")],
    alt: s("closed", "Closed", "red", "Close"),
  },
  {
    id: "customers",
    title: "Customers",
    noun: "customer",
    what: "Customer",
    about: "What they use",
    steps: [s("active", "Active", "mint")],
    alt: s("left", "Left", "plain", "Mark left"),
    amount: money("Yearly value"),
  },
  {
    id: "leads",
    title: "Leads",
    noun: "lead",
    what: "Lead",
    about: "What they asked for",
    steps: [
      s("new", "New", "lime"),
      s("contacted", "Contacted", "iris", "Mark contacted"),
      s("won", "Won", "mint", "Mark won"),
    ],
    alt: s("lost", "Lost", "plain", "Mark lost"),
    amount: money("Expected value"),
  },
  {
    id: "orders",
    title: "Orders",
    noun: "order",
    what: "Order",
    about: "What was ordered",
    steps: [
      s("new", "New", "lime"),
      s("confirmed", "Confirmed", "iris", "Confirm"),
      s("delivered", "Delivered", "mint", "Mark delivered"),
    ],
    alt: s("cancelled", "Cancelled", "red", "Cancel"),
    amount: money("Amount"),
  },
  {
    id: "deployments",
    title: "Deployment",
    noun: "deployment",
    what: "Customer and product",
    about: "Where it is being set up",
    steps: [
      s("queued", "Queued", "plain"),
      s("installing", "Installing", "lime", "Start"),
      s("live", "Live", "mint", "Mark live"),
    ],
    alt: s("held", "On hold", "red", "Hold"),
  },
  {
    id: "payments",
    title: "Finance",
    noun: "payment",
    what: "Payment",
    about: "What it is for",
    steps: [s("due", "Due", "lime"), s("paid", "Paid", "mint", "Mark paid")],
    alt: s("overdue", "Overdue", "red", "Mark overdue"),
    amount: money("Amount"),
  },
  {
    id: "licenses",
    late: true,
    title: "Licenses",
    noun: "license",
    what: "Product and seats",
    about: "Who it is issued to",
    steps: [s("requested", "Requested", "lime"), s("active", "Active", "mint", "Issue")],
    alt: s("suspended", "Suspended", "red", "Suspend"),
    gate: { step: "active", kind: "license" },
  },
  {
    id: "team",
    title: "Team",
    noun: "team member",
    what: "Name",
    about: "Role",
    steps: [s("active", "Active", "mint")],
    alt: s("away", "Away", "plain", "Mark away"),
  },
  {
    id: "products",
    late: true,
    title: "Products",
    noun: "product",
    what: "Product",
    about: "Short description",
    steps: [s("hidden", "Hidden", "plain"), s("live", "On sale", "mint", "Put on sale")],
    alt: s("stopped", "Stopped", "red", "Stop selling"),
    amount: money("Price"),
  },
  {
    id: "pricing",
    late: true,
    title: "Pricing & discounts",
    noun: "price rule",
    what: "Rule",
    about: "Who gets it and when",
    steps: [s("proposed", "Proposed", "lime"), s("live", "Live", "mint", "Make live")],
    alt: s("ended", "Ended", "plain", "End"),
    amount: { label: "Discount", unit: "percent" },
    gate: { step: "live", kind: "pricing" },
  },
  {
    id: "inventory",
    title: "Inventory",
    noun: "stock line",
    what: "Product",
    about: "Warehouse",
    steps: [s("stocked", "In stock", "mint")],
    alt: s("out", "Out of stock", "red", "Mark out of stock"),
    amount: count("Units"),
  },
  {
    id: "network",
    late: true,
    title: "Distribution network",
    noun: "dealer",
    what: "Dealer",
    about: "Area served",
    steps: [s("onboarding", "Joining", "lime"), s("active", "Active", "mint", "Activate")],
    alt: s("paused", "Paused", "plain", "Pause"),
  },
  {
    id: "campaigns",
    title: "Campaigns",
    noun: "campaign",
    what: "Campaign",
    about: "Offer and dates",
    steps: [
      s("draft", "Draft", "plain"),
      s("live", "Live", "mint", "Launch"),
      s("ended", "Ended", "plain", "End"),
    ],
    alt: s("paused", "Paused", "lime", "Pause"),
    amount: money("Budget"),
    gate: { step: "live", kind: "campaign" },
  },
  {
    id: "links",
    title: "Referral links",
    noun: "link",
    what: "Link name",
    about: "Web address",
    steps: [s("active", "Active", "mint")],
    alt: s("paused", "Paused", "plain", "Pause"),
    amount: count("Clicks"),
  },
  {
    id: "conversions",
    title: "Conversions",
    noun: "conversion",
    what: "Customer",
    about: "Which link or campaign it came from",
    steps: [s("pending", "To check", "lime"), s("confirmed", "Confirmed", "mint", "Confirm")],
    alt: s("rejected", "Not valid", "red", "Mark not valid"),
    amount: money("Sale value"),
  },
  {
    id: "referrals",
    title: "Customer referrals",
    noun: "referral",
    what: "Customer referred",
    about: "Who referred them",
    steps: [
      s("invited", "Invited", "plain"),
      s("joined", "Signed up", "iris", "Mark signed up"),
      s("paying", "Paying", "mint", "Mark paying"),
    ],
    alt: s("dropped", "Dropped", "plain", "Mark dropped"),
  },
  {
    id: "commissions",
    title: "Commissions",
    noun: "commission",
    what: "Commission for",
    about: "Sale or period it covers",
    steps: [s("pending", "To check", "lime"), s("approved", "In wallet", "mint", "Add to wallet")],
    alt: s("void", "Cancelled", "red", "Cancel"),
    amount: money("Amount"),
    credit: "approved",
  },
  {
    id: "payouts",
    title: "Payouts",
    noun: "payout",
    what: "Payout",
    about: "Bank or UPI it goes to",
    steps: [s("requested", "Requested", "lime"), s("paid", "Paid", "mint", "Pay out")],
    alt: s("declined", "Declined", "red", "Decline"),
    amount: money("Amount"),
    gate: { step: "paid", kind: "payout" },
    debit: "paid",
  },
  {
    id: "rewards",
    title: "Rewards",
    noun: "reward",
    what: "Reward",
    about: "What it was earned for",
    steps: [s("earned", "Earned", "lime"), s("given", "In wallet", "mint", "Add to wallet")],
    alt: s("void", "Cancelled", "red", "Cancel"),
    amount: money("Value"),
    credit: "given",
  },
  {
    id: "socials",
    late: true,
    title: "Social accounts",
    noun: "account",
    what: "Platform and handle",
    about: "What they post about",
    steps: [s("checking", "To check", "lime"), s("connected", "Verified", "mint", "Verify")],
    alt: s("removed", "Removed", "plain", "Remove from profile"),
    amount: count("Followers"),
  },
  {
    id: "content",
    title: "Content",
    noun: "post",
    what: "Post",
    about: "Platform and what it shows",
    steps: [
      s("draft", "Draft", "plain"),
      s("review", "In review", "lime", "Send to review"),
      s("published", "Published", "mint", "Publish"),
    ],
    alt: s("pulled", "Taken down", "red", "Take down"),
    gate: { step: "published", kind: "content" },
  },
  {
    id: "tickets",
    title: "Support tickets",
    noun: "ticket",
    what: "Problem",
    about: "Details",
    steps: [
      s("open", "Open", "lime"),
      s("answered", "Answered", "iris", "Mark answered"),
      s("closed", "Closed", "mint", "Close"),
    ],
  },
];

export const SETS: Record<string, SetDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export function stepOf(def: SetDef, id: string): Step {
  return (
    def.steps.find((x) => x.id === id) ??
    (def.alt?.id === id ? def.alt : undefined) ?? { id, name: id, tone: "plain" }
  );
}

/** The steps a record can move to from where it is. */
export function nextSteps(def: SetDef, at: string): Step[] {
  const first = def.steps[0];
  if (def.alt?.id === at) return first ? [{ ...first, verb: "Reopen" }] : [];
  const i = def.steps.findIndex((x) => x.id === at);
  const next = def.steps[i + 1];
  const last = i === def.steps.length - 1;
  return [
    ...(next ? [next] : []),
    ...(def.alt && (!last || def.steps.length === 1 || def.late) ? [def.alt] : []),
  ];
}
