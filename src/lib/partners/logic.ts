import { nowIso, uid } from "@/lib/boss/fmt";
import type { Level, State } from "@/lib/boss/types";

import { typeName } from "./modules";
import { goesToBoss, viewerName } from "./rules";
import { SETS, stepOf } from "./sets";
import type { Item, PartnerRequest, PartnersState, PartnerType, RequestKind } from "./types";

/** Changes to partner records. The store calls these, so every one lands in the history. */

export type Log = (text: string, level: Level, actor: string, scope: PartnerType) => void;

export const initialPartners = (): PartnersState => ({
  viewer: "boss",
  tabs: ["partners/overview"],
  partners: [],
  requests: [],
  items: [],
  limit: 50000,
  always: {
    registration: true,
    agreement: true,
    territory: true,
    license: true,
    payout: false,
    pricing: false,
    campaign: false,
    content: false,
    other: false,
  },
  seenAt: "",
});

export type RequestInput = Pick<PartnerRequest, "type" | "kind" | "title" | "detail"> &
  Partial<Pick<PartnerRequest, "amount" | "effect">>;

const actor = (s: State) => viewerName(s.partners.viewer, s.bossName);

/** A record reaching a step can move money in or out of its partner's wallet. */
function enter(s: State, item: Item, to: string) {
  const def = SETS[item.set];
  item.status = to;
  delete item.wait;
  const p = s.partners.partners.find((x) => x.id === item.partnerId);
  if (!def || !p || item.amount === undefined) return;
  if (def.credit === to) {
    p.wallet += item.amount;
    p.earned += item.amount;
  }
  if (def.debit === to) p.wallet = Math.max(0, p.wallet - item.amount);
}

/** AYRA takes a request from a dashboard and sends it where it belongs. */
function route(s: State, r: PartnerRequest, log: Log) {
  const name = typeName(r.type);
  if (!goesToBoss(r, s.partners)) {
    r.status = "ayra";
    log(`AYRA placed "${r.title}" in the approval center`, "info", "AYRA", r.type);
    return;
  }
  r.status = "boss";
  const waiting = s.approvals.find((a) => a.id === r.approvalId);
  if (waiting) {
    waiting.status = "pending";
    delete waiting.decidedAt;
  } else {
    r.approvalId = uid();
    s.approvals.unshift({
      id: r.approvalId,
      title: `${name}: ${r.title}`,
      kind: r.amount === undefined ? "critical" : "financial",
      from: "AYRA",
      detail: `${r.detail} Sent from the ${name} dashboard.`.trim(),
      ...(r.amount === undefined ? {} : { amount: r.amount }),
      status: "pending",
      note: "",
      createdAt: nowIso(),
      effect: { type: "partner", requestId: r.id },
      ...(r.example ? { example: true } : {}),
    });
  }
  log(`AYRA sent "${r.title}" to the Boss for a decision`, "warn", "AYRA", r.type);
}

export function addRequest(s: State, input: RequestInput, log: Log) {
  const r: PartnerRequest = {
    id: uid(),
    status: "ayra",
    note: "",
    from: actor(s),
    createdAt: nowIso(),
    ...input,
  };
  s.partners.requests.unshift(r);
  log(`Asked for approval: ${r.title}`, "info", r.from, r.type);
  route(s, r, log);
}

const VERB = { approved: "Approved", rejected: "Rejected", changes: "Changes asked on" };

/** Records a decision and carries it out on the dashboard the request came from. */
export function settle(
  s: State,
  id: string,
  status: "approved" | "rejected" | "changes",
  note: string,
  by: "Boss" | "Partner desk",
  log: Log,
) {
  const r = s.partners.requests.find((x) => x.id === id);
  if (!r || (r.status !== "ayra" && r.status !== "boss")) return;
  r.status = status;
  r.note = note;
  r.by = by;
  r.decidedAt = nowIso();
  const fx = r.effect;
  if (fx?.type === "activate") {
    const p = s.partners.partners.find((x) => x.id === fx.partnerId);
    if (p) {
      p.stage = status === "approved" ? "active" : status === "rejected" ? "rejected" : "verifying";
      if (status === "approved") p.joinedAt = nowIso();
    }
  }
  if (fx?.type === "item") {
    const item = s.partners.items.find((x) => x.id === fx.itemId);
    if (item && status === "approved") enter(s, item, fx.status);
    else if (item) delete item.wait;
  }
  const level: Level = status === "approved" ? "good" : "warn";
  if (by === "Boss") {
    log(
      `AYRA returned the Boss's decision to the ${typeName(r.type)} dashboard. ${VERB[status]}: ${r.title}`,
      level,
      "AYRA",
      r.type,
    );
  } else log(`${VERB[status]}: ${r.title}`, level, actor(s), r.type);
}

/** After changes were asked for, the dashboard sends the same request again. */
export function resendRequest(s: State, id: string, log: Log) {
  const r = s.partners.requests.find((x) => x.id === id);
  if (!r || r.status !== "changes") return;
  delete r.decidedAt;
  delete r.by;
  const fx = r.effect;
  if (fx?.type === "activate") {
    const p = s.partners.partners.find((x) => x.id === fx.partnerId);
    if (p) p.stage = "approval";
  }
  if (fx?.type === "item") {
    const item = s.partners.items.find((x) => x.id === fx.itemId);
    if (item) item.wait = fx.status;
  }
  log(`Sent again: ${r.title}`, "info", actor(s), r.type);
  route(s, r, log);
}

/** Moves a record to a step, or asks for approval first when that step needs one. */
export function moveItem(s: State, id: string, to: string, log: Log) {
  const item = s.partners.items.find((x) => x.id === id);
  const def = item && SETS[item.set];
  if (!item || !def || item.wait) return;
  const step = stepOf(def, to);
  if (def.gate?.step === to) {
    const p = s.partners.partners.find((x) => x.id === item.partnerId);
    item.wait = to;
    const kind: RequestKind = def.gate.kind;
    addRequest(
      s,
      {
        type: item.type,
        kind,
        title: `${step.verb ?? step.name}: ${item.title}`,
        detail: [item.detail, p ? `For ${p.name}.` : ""]
          .filter(Boolean)
          .join(". ")
          .replace("..", "."),
        ...(def.amount?.unit === "money" && item.amount !== undefined
          ? { amount: item.amount }
          : {}),
        effect: { type: "item", itemId: item.id, status: to },
      },
      log,
    );
    return;
  }
  enter(s, item, to);
  log(
    `${def.noun} "${item.title}" is now ${step.name.toLowerCase()}`.replace(/^./, (c) =>
      c.toUpperCase(),
    ),
    "info",
    actor(s),
    item.type,
  );
}
