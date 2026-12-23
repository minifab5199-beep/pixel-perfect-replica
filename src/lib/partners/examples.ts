import { addDays, set as setTime } from "date-fns";

import type { Approval } from "@/lib/boss/types";

import { setsOf, typeName, TYPES } from "./modules";
import { goesToBoss } from "./rules";
import { SETS } from "./sets";
import type { Item, Partner, PartnerRequest, PartnersState, PartnerType, Stage } from "./types";

type Row = [
  name: string,
  contact: string,
  region: string,
  plan: string,
  stage: Stage,
  sales: number,
];

const PEOPLE: Record<PartnerType, Row[]> = {
  franchise: [
    ["Vala Point Pune", "Rohit Kulkarni", "Pune, Maharashtra", "City franchise", "active", 1840000],
    [
      "Vala Point Indore",
      "Sneha Jain",
      "Indore, Madhya Pradesh",
      "City franchise",
      "active",
      960000,
    ],
    ["Vala Point Kochi", "Anil Varghese", "Kochi, Kerala", "District franchise", "approval", 0],
    ["Vala Point Surat", "Hetal Desai", "Surat, Gujarat", "City franchise", "verifying", 0],
  ],
  reseller: [
    ["Brightline Systems", "Farhan Qureshi", "Hyderabad", "Gold reseller", "active", 1270000],
    ["Kiran Infotech", "Kiran Reddy", "Vijayawada", "Silver reseller", "active", 540000],
    ["Netcore Traders", "Pooja Bansal", "Jaipur", "Silver reseller", "applied", 0],
  ],
  affiliate: [
    ["TechBachat Blog", "Vivek Sharma", "Online", "Standard, 12%", "active", 310000],
    ["SmallBiz Guide", "Nandini Rao", "Online", "Standard, 12%", "active", 185000],
    ["Dukaan Digital", "Imran Sheikh", "Online", "Standard, 12%", "applied", 0],
  ],
  distributor: [
    [
      "Western Software Distributors",
      "Mahesh Patil",
      "Maharashtra and Goa",
      "State",
      "active",
      3260000,
    ],
    ["Deccan Channel Partners", "Lakshmi Iyer", "Karnataka", "State", "active", 2140000],
    ["Northgate Distribution", "Harpreet Gill", "Punjab", "State", "verifying", 0],
  ],
  influencer: [
    ["Riya Talks Tech", "Riya Malhotra", "Instagram, YouTube", "Creator", "active", 220000],
    ["Startup Chai", "Aditya Menon", "YouTube", "Creator", "active", 140000],
    ["Shop Owner Diaries", "Kavita Solanki", "Instagram", "Creator", "approval", 0],
  ],
  referral: [
    ["Saffron Foods", "Deepak Arora", "Delhi", "Customer referral", "active", 96000],
    ["Northline Clinics", "Dr. Asha Pillai", "Chennai", "Customer referral", "active", 64000],
    ["Kaveri Textiles", "Suresh Gowda", "Bengaluru", "Customer referral", "applied", 0],
  ],
};

/** Three example records for each kind: title, detail, which step it is at, amount. */
const ITEMS: Record<string, [string, string, number, number?][]> = {
  plans: [
    ["Starter", "One city, up to 3 staff logins", 1, 150000],
    ["Growth", "One district, training included", 1, 400000],
    ["Festival offer", "Starter with the first quarter of support free", 0, 120000],
  ],
  agreements: [
    ["Partner agreement 2026", "12 months, renews each April", 2],
    ["Territory addendum", "Adds the neighbouring district", 0],
    ["Renewal for next year", "Same terms, 24 months", 0],
  ],
  territories: [
    ["West zone", "Pune, Satara and Kolhapur", 1],
    ["Central zone", "Indore, Ujjain and Dewas", 1],
    ["Coastal belt", "Open for a new partner", 0],
  ],
  branches: [
    ["Kothrud branch", "Karve Road, Pune", 1],
    ["Vijay Nagar branch", "Scheme 54, Indore", 1],
    ["Hinjewadi branch", "Phase 1, opening next month", 0],
  ],
  customers: [
    ["Shree Medicals", "Billing software, 3 counters", 0, 36000],
    ["Annapurna Caterers", "Order and stock app", 0, 48000],
    ["Lotus Dental Care", "Appointment app", 0, 24000],
  ],
  leads: [
    ["Green Valley School", "Fee collection software", 0, 180000],
    ["Mehta Hardware", "Billing with GST reports", 1, 42000],
    ["City Gym", "Membership app", 2, 60000],
  ],
  orders: [
    ["Billing software, 5 licenses", "Shree Medicals", 2, 90000],
    ["Stock app, yearly plan", "Annapurna Caterers", 1, 48000],
    ["Website with booking", "Lotus Dental Care", 0, 35000],
  ],
  deployments: [
    ["Shree Medicals, billing software", "Main shop and two counters", 2],
    ["Annapurna Caterers, stock app", "Kitchen tablet and office", 1],
    ["Mehta Hardware, billing", "Waiting for their GST details", 0],
  ],
  payments: [
    ["Franchise fee, second part", "Due by the 10th", 0, 200000],
    ["Royalty for last month", "8% of sales", 1, 76800],
    ["Stock purchase", "Invoice from head office", 1, 310000],
  ],
  licenses: [
    ["Billing software, 25 seats", "For branch customers", 1],
    ["Appointment app, 10 seats", "For branch customers", 1],
    ["Stock app, 15 seats", "Needed for two new customers", 0],
  ],
  team: [
    ["Amit Pawar", "Sales lead", 0],
    ["Shruti Naik", "Support", 0],
    ["Yusuf Khan", "Installation", 0],
  ],
  products: [
    ["Billing software", "GST billing for shops", 1, 18000],
    ["Appointment app", "For clinics and salons", 1, 24000],
    ["School fee software", "New this quarter", 0, 60000],
  ],
  pricing: [
    ["Gold partner discount", "On every product, all year", 1, 25],
    ["Bulk order discount", "Ten licenses or more", 1, 10],
    ["Year end offer", "December orders only", 0, 15],
  ],
  inventory: [
    ["Billing software license packs", "Mumbai warehouse", 0, 420],
    ["Barcode scanner kits", "Pune warehouse", 0, 85],
    ["Receipt printers", "Pune warehouse", 0, 12],
  ],
  network: [
    ["Sai Computers", "Nashik", 1],
    ["Om Systems", "Aurangabad", 1],
    ["Pixel Point", "Goa, joining this month", 0],
  ],
  campaigns: [
    ["Diwali billing offer", "20% off for new shops, 1 to 15 November", 1, 40000],
    ["Clinic software push", "Free setup for clinics in January", 0, 25000],
    ["Back to school", "School fee software, ended in June", 2, 30000],
  ],
  links: [
    ["Home page link", "softwarevala.example/r/home", 0, 1840],
    ["Billing offer link", "softwarevala.example/r/billing", 0, 962],
    ["Clinic app link", "softwarevala.example/r/clinic", 0, 311],
  ],
  conversions: [
    ["Mehta Hardware", "Billing offer link", 1, 42000],
    ["City Gym", "Home page link", 0, 60000],
    ["Lotus Dental Care", "Clinic app link", 1, 24000],
  ],
  referrals: [
    ["Green Valley School", "Referred after their own launch", 1],
    ["Bharat Opticals", "Referred by the owner", 2],
    ["Sunrise Bakery", "Invitation sent last week", 0],
  ],
  commissions: [
    ["Mehta Hardware order", "12% of the first year", 0, 5040],
    ["Lotus Dental Care order", "12% of the first year", 1, 2880],
    ["Sales for last quarter", "Quarterly bonus", 0, 18000],
  ],
  payouts: [
    ["Payout for last month", "Bank account ending 4417", 1, 22000],
    ["Payout for this month", "UPI", 0, 9000],
  ],
  rewards: [
    ["First paying referral", "Bharat Opticals started paying", 1, 2000],
    ["Three referrals this quarter", "Bonus reward", 0, 5000],
    ["Festival bonus", "For the Diwali campaign", 0, 3000],
  ],
  socials: [
    ["Instagram @riyatalkstech", "Apps and tools for small shops", 1, 184000],
    ["YouTube Riya Talks Tech", "Weekly reviews", 1, 96000],
    ["LinkedIn page", "Added this week", 0, 4200],
  ],
  content: [
    ["Reel: billing in 30 seconds", "Instagram, product demo", 2],
    ["Video: one week with the stock app", "YouTube, long review", 1],
    ["Story set for the Diwali offer", "Instagram, three stories", 0],
  ],
  tickets: [
    ["Commission not showing for one order", "Order placed on the 3rd", 0],
    ["Need the latest price list", "For a customer meeting", 1],
    ["Change of bank account", "New account details sent by email", 2],
  ],
};

/** Partner records shown only while the Boss has examples switched on. */
export function partnerExamples(rules: Pick<PartnersState, "limit" | "always">) {
  const now = new Date();
  const at = (n: number, h: number) =>
    setTime(addDays(now, n), { hours: h, minutes: 0, seconds: 0 }).toISOString();
  const example = true;
  const partners: Partner[] = [];
  const items: Item[] = [];
  const requests: PartnerRequest[] = [];
  const approvals: Approval[] = [];

  // Each example request is routed by the rules in force, exactly as a new one would be.
  const ask = (r: Omit<PartnerRequest, "note" | "from" | "example" | "status">) => {
    const toBoss = goesToBoss(r, rules);
    const req: PartnerRequest = {
      ...r,
      status: toBoss ? "boss" : "ayra",
      note: "",
      from: `${typeName(r.type)} dashboard`,
      example,
    };
    if (toBoss) {
      req.approvalId = `ex-pa-${r.id}`;
      approvals.push({
        id: req.approvalId,
        title: `${typeName(r.type)}: ${r.title}`,
        kind: r.amount === undefined ? "critical" : "financial",
        from: "AYRA",
        detail: `${r.detail} Sent from the ${typeName(r.type)} dashboard.`,
        ...(r.amount === undefined ? {} : { amount: r.amount }),
        status: "pending",
        note: "",
        createdAt: r.createdAt,
        effect: { type: "partner", requestId: r.id },
        example,
      });
    }
    requests.push(req);
  };

  for (const { id: type } of TYPES) {
    const mine: Partner[] = PEOPLE[type].map(([name, contact, region, plan, stage, sales], i) => {
      const live = stage === "active";
      const earned = Math.round(sales * 0.1);
      return {
        id: `ex-${type}-${i}`,
        type,
        name,
        contact,
        email: `${contact.split(" ").at(-1)?.toLowerCase() ?? "partner"}@example.com`,
        phone: `+91 98${String(20000000 + i * 1234567 + type.length * 345678).slice(0, 8)}`,
        region,
        plan,
        stage,
        checks: {
          identity: stage !== "applied",
          business: live || stage === "approval",
          bank: live || stage === "approval",
        },
        joinedAt: at(-40 - i * 55, 10),
        sales,
        customers: live ? Math.round(sales / 42000) : 0,
        earned,
        wallet: live ? Math.round(earned * 0.3) : 0,
        example,
      };
    });
    partners.push(...mine);
    const active = mine.filter((p) => p.stage === "active");

    for (const p of mine.filter((x) => x.stage === "approval")) {
      ask({
        id: `ex-r-${p.id}`,
        type,
        kind: "registration",
        title: `Activate ${p.name}`,
        detail: `${p.contact}, ${p.region}. Plan: ${p.plan}. All three checks passed.`,
        createdAt: at(-1, 15),
        effect: { type: "activate", partnerId: p.id },
      });
    }

    for (const setId of setsOf(type)) {
      const def = SETS[setId];
      if (!def) continue;
      (ITEMS[setId] ?? []).forEach(([title, detail, step, amount], i) => {
        const owner = active[i % Math.max(active.length, 1)];
        const item: Item = {
          id: `ex-${type}-${setId}-${i}`,
          type,
          set: setId,
          title,
          detail,
          status: def.steps[step]?.id ?? def.steps[0]?.id ?? "",
          ...(amount === undefined ? {} : { amount }),
          ...(owner ? { partnerId: owner.id } : {}),
          at: at(-2 - i * 3, 11),
          example,
        };
        const gate = def.gate;
        const before = gate ? def.steps.findIndex((x) => x.id === gate.step) - 1 : -1;
        // One open request per dashboard shows AYRA's routing at work.
        if (
          gate &&
          step === before &&
          !requests.some((r) => r.type === type && r.effect?.type === "item")
        ) {
          item.wait = gate.step;
          ask({
            id: `ex-r-${item.id}`,
            type,
            kind: gate.kind,
            title: `${def.steps[before + 1]?.verb ?? "Approve"}: ${title}`,
            detail: owner ? `${detail}. For ${owner.name}.` : `${detail}.`,
            ...(def.amount?.unit === "money" && amount !== undefined ? { amount } : {}),
            createdAt: at(0, 9 + (i % 3)),
            effect: { type: "item", itemId: item.id, status: gate.step },
          });
        }
        items.push(item);
      });
    }
  }
  return { partners, items, requests, approvals };
}
