export type PartnerType =
  "franchise" | "reseller" | "affiliate" | "distributor" | "influencer" | "referral";

/** Who is looking: the Boss sees every dashboard, a partner only their own. */
export type Viewer = "boss" | PartnerType;

export type Stage = "applied" | "verifying" | "approval" | "active" | "suspended" | "rejected";

export type Partner = {
  id: string;
  type: PartnerType;
  name: string;
  contact: string;
  email: string;
  phone: string;
  region: string;
  plan: string;
  stage: Stage;
  checks: { identity: boolean; business: boolean; bank: boolean };
  joinedAt: string;
  sales: number;
  customers: number;
  earned: number;
  wallet: number;
  example?: boolean;
};

export type RequestKind =
  | "registration"
  | "agreement"
  | "territory"
  | "license"
  | "payout"
  | "pricing"
  | "campaign"
  | "content"
  | "other";

/** ayra: waiting at the partner desk. boss: AYRA sent it to the Boss. */
export type RequestStatus = "ayra" | "boss" | "approved" | "rejected" | "changes";

/** What an approved request does. Nothing here happens before the decision. */
export type PartnerEffect =
  { type: "activate"; partnerId: string } | { type: "item"; itemId: string; status: string };

export type PartnerRequest = {
  id: string;
  type: PartnerType;
  kind: RequestKind;
  title: string;
  detail: string;
  amount?: number;
  status: RequestStatus;
  note: string;
  from: string;
  createdAt: string;
  decidedAt?: string;
  /** Who decided: the Boss, with AYRA carrying the answer back, or the partner desk. */
  by?: "Boss" | "Partner desk";
  approvalId?: string;
  effect?: PartnerEffect;
  example?: boolean;
};

/** One record on a dashboard page: a campaign, an order, a branch, a ticket and so on. */
export type Item = {
  id: string;
  type: PartnerType;
  set: string;
  title: string;
  detail: string;
  status: string;
  amount?: number;
  partnerId?: string;
  /** The step this record is waiting to move to, while a request is open. */
  wait?: string;
  at: string;
  example?: boolean;
};

export type PartnersState = {
  viewer: Viewer;
  tabs: string[];
  partners: Partner[];
  requests: PartnerRequest[];
  items: Item[];
  /** Money requests of this amount or more go to the Boss. */
  limit: number;
  /** Kinds of request that always go to the Boss. */
  always: Record<RequestKind, boolean>;
  seenAt: string;
};
