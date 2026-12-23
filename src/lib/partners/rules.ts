import { PARTNER_MODULES, typeName, TYPES, type PartnerModule } from "./modules";
import { SETS } from "./sets";
import type {
  Item,
  Partner,
  PartnerRequest,
  PartnersState,
  PartnerType,
  RequestKind,
  Viewer,
} from "./types";

export const KINDS: { id: RequestKind; name: string }[] = [
  { id: "registration", name: "New partner" },
  { id: "agreement", name: "Agreement" },
  { id: "territory", name: "Territory" },
  { id: "license", name: "License" },
  { id: "payout", name: "Payout" },
  { id: "pricing", name: "Pricing" },
  { id: "campaign", name: "Campaign" },
  { id: "content", name: "Content" },
  { id: "other", name: "Other" },
];
export const kindName = (k: RequestKind) => KINDS.find((x) => x.id === k)?.name ?? "Other";

/** AYRA's routing: critical requests go to the Boss, the rest stay at the partner desk. */
export function goesToBoss(
  r: Pick<PartnerRequest, "kind" | "amount">,
  p: Pick<PartnersState, "limit" | "always">,
) {
  return p.always[r.kind] || (p.limit > 0 && (r.amount ?? 0) >= p.limit);
}

/** The partner types a viewer may see. */
export const typesFor = (viewer: Viewer): PartnerType[] =>
  viewer === "boss" ? TYPES.map((t) => t.id) : [viewer];

/** A partner sees only their own dashboard and the shared pages. */
export function modulesFor(viewer: Viewer): PartnerModule[] {
  if (viewer === "boss") return PARTNER_MODULES;
  return PARTNER_MODULES.filter((m) => m.type === viewer || m.id === "hub");
}

export const canOpen = (viewer: Viewer, moduleId: string) =>
  modulesFor(viewer).some((m) => m.id === moduleId);

export const viewerName = (viewer: Viewer, bossName: string) =>
  viewer === "boss" ? bossName : `${typeName(viewer)} partner`;

export const isWaiting = (r: PartnerRequest) => r.status === "ayra" || r.status === "boss";

/** The number shown on a sidebar button: requests still waiting for a decision. */
export function waitingFor(p: PartnersState, moduleId: string) {
  const m = PARTNER_MODULES.find((x) => x.id === moduleId);
  if (!m) return 0;
  const mine = typesFor(p.viewer);
  return p.requests.filter(
    (r) =>
      isWaiting(r) &&
      mine.includes(r.type) &&
      (m.type ? r.type === m.type : m.id === "hub" || r.kind === "registration"),
  ).length;
}

export const partnerOf = (p: PartnersState, id: string | undefined): Partner | undefined =>
  id ? p.partners.find((x) => x.id === id) : undefined;

export function amountText(item: Item, money: (n: number) => string) {
  const a = SETS[item.set]?.amount;
  if (!a || item.amount === undefined) return "";
  if (a.unit === "money") return money(item.amount);
  if (a.unit === "percent") return `${item.amount}%`;
  return `${item.amount.toLocaleString("en-IN")} ${a.label.toLowerCase()}`;
}
