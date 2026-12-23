import { Check } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { day, money, nowIso, uid } from "@/lib/boss/fmt";
import { useGo } from "@/lib/boss/nav";
import { useBoss } from "@/lib/boss/store";
import { typeName, TYPES } from "@/lib/partners/modules";
import { isWaiting } from "@/lib/partners/rules";
import { SETS, stepOf } from "@/lib/partners/sets";
import type { Partner, Stage } from "@/lib/partners/types";
import { cn } from "@/lib/utils";

import {
  AyraFace,
  Choice,
  Empty,
  ExampleTag,
  FormDialog,
  Glass,
  Monogram,
  Pill,
  Row,
  SureButton,
  SwitchRow,
  type Tone,
} from "../boss/kit";
import { Slab } from "../boss/views/home";
import { EventList } from "../boss/views/reports";
import { partnerEvents } from "./insight";
import type { Scope } from "./page";
import { RouteTrack, STATUS } from "./requests";

export const STAGE: Record<Stage, { name: string; tone: Tone }> = {
  applied: { name: "Applied", tone: "lime" },
  verifying: { name: "Being checked", tone: "iris" },
  approval: { name: "Waiting for approval", tone: "lime" },
  active: { name: "Active", tone: "mint" },
  suspended: { name: "Suspended", tone: "red" },
  rejected: { name: "Rejected", tone: "red" },
};

const CHECKS = [
  { id: "identity", name: "Identity", detail: "Photo ID and address match the application." },
  { id: "business", name: "Business", detail: "Registration and GST details are valid." },
  { id: "bank", name: "Bank", detail: "The bank account is in the partner's name." },
] as const;

const allChecked = (p: Partner) => CHECKS.every((c) => p.checks[c.id]);

/** What can be done with an application at each stage. Only the Boss's side may do it. */
function useApplicant() {
  const { partnerChange, partnerAsk } = useBoss();
  const stage = (p: Partner, to: Stage, text: string) =>
    partnerChange(p.type, text, (s) => {
      const x = s.partners.partners.find((y) => y.id === p.id);
      if (x) x.stage = to;
    });
  return {
    start: (p: Partner) => stage(p, "verifying", `Started the checks for ${p.name}`),
    reject: (p: Partner) => stage(p, "rejected", `Rejected the application from ${p.name}`),
    reopen: (p: Partner) => stage(p, "applied", `Reopened the application from ${p.name}`),
    check: (p: Partner, id: (typeof CHECKS)[number]["id"], on: boolean) =>
      partnerChange(p.type, `${on ? "Passed" : "Cleared"} the ${id} check for ${p.name}`, (s) => {
        const x = s.partners.partners.find((y) => y.id === p.id);
        if (x) x.checks[id] = on;
      }),
    send: (p: Partner) => {
      if (!allChecked(p)) return;
      stage(p, "approval", `Finished the checks for ${p.name}`);
      partnerAsk({
        type: p.type,
        kind: "registration",
        title: `Activate ${p.name}`,
        detail: `${p.contact}, ${p.region}. Plan: ${p.plan || "not chosen"}. All three checks passed.`,
        effect: { type: "activate", partnerId: p.id },
      });
    },
  };
}

function Where({ p }: { p: Partner }) {
  const r = useBoss((s) =>
    s.partners.requests.find(
      (x) => x.effect?.type === "activate" && x.effect.partnerId === p.id && isWaiting(x),
    ),
  );
  return r ? <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].name}</Pill> : null;
}

function Applicant({ p, scope }: { p: Partner; scope: Scope }) {
  const act = useApplicant();
  return (
    <Row
      lead={<Monogram name={p.name} on={p.stage !== "rejected"} />}
      title={p.name}
      tag={
        <>
          <Pill tone={STAGE[p.stage].tone}>{STAGE[p.stage].name}</Pill>
          {p.stage === "approval" && <Where p={p} />}
          {scope.many && <Pill>{typeName(p.type)}</Pill>}
          <ExampleTag show={p.example} />
        </>
      }
      detail={[p.contact, p.region, p.plan].filter(Boolean).join(" · ")}
    >
      {scope.boss && p.stage === "applied" && (
        <>
          <Button size="sm" variant="secondary" onClick={() => act.start(p)}>
            Start checks
          </Button>
          <SureButton onSure={() => act.reject(p)}>Reject</SureButton>
        </>
      )}
      {p.stage === "verifying" &&
        CHECKS.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={!scope.boss}
            aria-pressed={p.checks[c.id]}
            onClick={() => act.check(p, c.id, !p.checks[c.id])}
            className={cn(
              "flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors disabled:cursor-default pointer-coarse:h-10",
              p.checks[c.id] ? "bg-mint/18 text-mint" : "bg-muted text-muted-foreground",
            )}
          >
            {p.checks[c.id] && <Check aria-hidden className="size-3.5" />}
            {c.name}
          </button>
        ))}
      {scope.boss && p.stage === "verifying" && (
        <Button size="sm" disabled={!allChecked(p)} onClick={() => act.send(p)}>
          Send for approval
        </Button>
      )}
      {scope.boss && p.stage === "rejected" && (
        <Button size="sm" variant="ghost" onClick={() => act.reopen(p)}>
          Reopen
        </Button>
      )}
    </Row>
  );
}

const JOINING: Stage[] = ["applied", "verifying", "approval", "rejected"];

export function Apply({ scope }: { scope: Scope }) {
  const s = useBoss();
  const [show, setShow] = useState<"all" | Stage>("all");
  const first = scope.types[0];
  if (!first) return null;
  const list = s.partners.partners.filter(
    (p) => scope.types.includes(p.type) && JOINING.includes(p.stage),
  );
  const shown = list.filter((p) => show === "all" || p.stage === show);
  return (
    <Glass
      title="Applications"
      note="An application is checked, then AYRA takes it for approval. The partner becomes active only after that."
      action={
        <FormDialog
          title="New partner application"
          submit="Add application"
          trigger={
            <Button size="sm" variant="secondary">
              New application
            </Button>
          }
          fields={[
            ...(scope.many
              ? [
                  {
                    name: "type",
                    label: "Partner type",
                    type: "select" as const,
                    options: scope.types.map((t) => ({ value: t, label: typeName(t) })),
                  },
                ]
              : []),
            { name: "name", label: "Business or partner name", required: true },
            { name: "contact", label: "Contact person", required: true },
            { name: "email", label: "Email", type: "email" },
            { name: "phone", label: "Phone" },
            { name: "region", label: "City or area" },
            { name: "plan", label: "Plan they want" },
          ]}
          onSubmit={(v) => {
            const type = scope.types.find((t) => t === v["type"]) ?? first;
            const p: Partner = {
              id: uid(),
              type,
              name: v["name"] ?? "",
              contact: v["contact"] ?? "",
              email: v["email"] ?? "",
              phone: v["phone"] ?? "",
              region: v["region"] ?? "",
              plan: v["plan"] ?? "",
              stage: "applied",
              checks: { identity: false, business: false, bank: false },
              joinedAt: nowIso(),
              sales: 0,
              customers: 0,
              earned: 0,
              wallet: 0,
            };
            s.partnerChange(type, `New ${typeName(type)} application from ${p.name}`, (d) => {
              d.partners.partners.unshift(p);
            });
          }}
        />
      }
    >
      {list.length > 0 && (
        <div className="mb-4">
          <Choice
            small
            label="Applications by stage"
            value={show}
            onChange={setShow}
            options={[
              { id: "all", name: `All ${list.length}` },
              ...JOINING.map((id) => ({
                id,
                name: `${STAGE[id].name} ${list.filter((p) => p.stage === id).length}`,
              })),
            ]}
          />
        </div>
      )}
      {shown.length === 0 ? (
        <Empty>
          {list.length
            ? "No application at this stage."
            : "No applications are open. Add one when a new partner wants to join."}
        </Empty>
      ) : (
        <ul>
          {shown.map((p) => (
            <Applicant key={p.id} p={p} scope={scope} />
          ))}
        </ul>
      )}
    </Glass>
  );
}

export function Verify({ scope }: { scope: Scope }) {
  const s = useBoss();
  const act = useApplicant();
  const list = s.partners.partners.filter(
    (p) => scope.types.includes(p.type) && (p.stage === "applied" || p.stage === "verifying"),
  );
  if (!list.length) {
    return (
      <Empty>
        No partner is waiting to be checked. New applications appear here automatically.
      </Empty>
    );
  }
  return (
    <div className="grid gap-4 @3xl:grid-cols-2">
      {list.map((p) => (
        <Glass
          key={p.id}
          title={p.name}
          note={[typeName(p.type), p.contact, p.region].filter(Boolean).join(" · ")}
          action={
            p.stage === "applied" ? (
              <Button size="sm" variant="secondary" onClick={() => act.start(p)}>
                Start checks
              </Button>
            ) : (
              <Button size="sm" disabled={!allChecked(p)} onClick={() => act.send(p)}>
                Send for approval
              </Button>
            )
          }
        >
          <ul>
            {CHECKS.map((c) => (
              <SwitchRow
                key={c.id}
                title={`${c.name} check`}
                detail={c.detail}
                on={p.checks[c.id]}
                disabled={p.stage !== "verifying"}
                onChange={(on) => act.check(p, c.id, on)}
              />
            ))}
          </ul>
        </Glass>
      ))}
    </div>
  );
}

export function Directory({ scope }: { scope: Scope }) {
  const s = useBoss();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [show, setShow] = useState<"all" | "active" | "joining" | "stopped">("all");
  const cash = (n: number) => money(n, s.currency);
  const group = (p: Partner) =>
    p.stage === "active"
      ? "active"
      : p.stage === "suspended" || p.stage === "rejected"
        ? "stopped"
        : "joining";
  const all = s.partners.partners.filter((p) => scope.types.includes(p.type));
  const shown = all.filter(
    (p) =>
      (type === "all" || p.type === type) &&
      (show === "all" || group(p) === show) &&
      `${p.name} ${p.contact} ${p.region}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const set = (p: Partner, to: Stage, text: string) =>
    s.partnerChange(
      p.type,
      text,
      (d) => {
        const x = d.partners.partners.find((y) => y.id === p.id);
        if (x) x.stage = to;
      },
      "warn",
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, person or city"
          aria-label="Search partners"
          className="max-w-xs min-w-40 flex-1"
        />
        <Choice
          label="Partners by state"
          value={show}
          onChange={setShow}
          options={[
            { id: "all", name: `All ${all.length}` },
            { id: "active", name: "Active" },
            { id: "joining", name: "Joining" },
            { id: "stopped", name: "Stopped" },
          ]}
        />
      </div>
      {scope.many && (
        <Choice
          small
          label="Partner type"
          value={type}
          onChange={setType}
          options={[
            { id: "all", name: "Every type" },
            ...TYPES.map((t) => ({ id: t.id, name: t.name })),
          ]}
        />
      )}
      <Glass>
        {shown.length === 0 ? (
          <Empty>
            {all.length
              ? "No partner matches. Change the search or the filters."
              : "No partners yet. Add the first application under Partner Registration."}
          </Empty>
        ) : (
          <ul>
            {shown.map((p) => (
              <Row
                key={p.id}
                lead={<Monogram name={p.name} on={p.stage === "active"} />}
                title={p.name}
                tag={
                  <>
                    <Pill tone={STAGE[p.stage].tone}>{STAGE[p.stage].name}</Pill>
                    <Pill>{typeName(p.type)}</Pill>
                    <ExampleTag show={p.example} />
                  </>
                }
                detail={
                  <>
                    {[p.contact, p.region, p.plan].filter(Boolean).join(" · ")}
                    <span className="block">
                      {[p.email, p.phone, p.stage === "active" ? `Since ${day(p.joinedAt)}` : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </>
                }
              >
                {p.stage === "active" && (
                  <span className="text-lg font-medium">{cash(p.sales)}</span>
                )}
                {scope.boss && (
                  <FormDialog
                    title={`Details of ${p.name}`}
                    submit="Save"
                    trigger={
                      <Button size="sm" variant="ghost">
                        Edit
                      </Button>
                    }
                    fields={[
                      {
                        name: "contact",
                        label: "Contact person",
                        value: p.contact,
                        required: true,
                      },
                      { name: "email", label: "Email", type: "email", value: p.email },
                      { name: "phone", label: "Phone", value: p.phone },
                      { name: "region", label: "City or area", value: p.region },
                      { name: "plan", label: "Plan", value: p.plan },
                    ]}
                    onSubmit={(v) =>
                      s.partnerChange(p.type, `Updated the details of ${p.name}`, (d) => {
                        const x = d.partners.partners.find((y) => y.id === p.id);
                        if (!x) return;
                        x.contact = v["contact"] ?? x.contact;
                        x.email = v["email"] ?? "";
                        x.phone = v["phone"] ?? "";
                        x.region = v["region"] ?? "";
                        x.plan = v["plan"] ?? "";
                      })
                    }
                  />
                )}
                {scope.boss && p.stage === "active" && (
                  <SureButton onSure={() => set(p, "suspended", `Suspended ${p.name}`)}>
                    Suspend
                  </SureButton>
                )}
                {scope.boss && p.stage === "suspended" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => set(p, "active", `Brought ${p.name} back`)}
                  >
                    Bring back
                  </Button>
                )}
              </Row>
            ))}
          </ul>
        )}
      </Glass>
    </div>
  );
}

const RANK = ["signed", "sent", "draft", "expired"];

/** Which active partners are covered by a signed agreement, and which are not. */
export function Coverage({ scope }: { scope: Scope }) {
  const s = useBoss();
  const go = useGo();
  const def = SETS["agreements"];
  const list = s.partners.partners.filter(
    (p) => p.stage === "active" && scope.types.includes(p.type),
  );
  const best = (p: Partner) =>
    s.partners.items
      .filter((i) => i.set === "agreements" && i.partnerId === p.id)
      .sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status))[0];
  const covered = list.filter((p) => best(p)?.status === "signed").length;
  if (!def) return null;
  return (
    <Glass
      title="Agreement cover"
      note={
        list.length ? `${covered} of ${list.length} active partners have a signed agreement.` : ""
      }
      action={
        <Button size="sm" variant="secondary" onClick={() => go("hub/agreements")}>
          Agreement Management
        </Button>
      }
    >
      {list.length === 0 ? (
        <Empty>Active partners and the state of their agreements appear here.</Empty>
      ) : (
        <ul>
          {list.map((p) => {
            const a = best(p);
            const step = a && stepOf(def, a.status);
            return (
              <Row
                key={p.id}
                lead={<Monogram name={p.name} />}
                title={p.name}
                tag={
                  <>
                    {step ? (
                      <Pill tone={step.tone}>{step.name}</Pill>
                    ) : (
                      <Pill tone="red">No agreement</Pill>
                    )}
                    <Pill>{typeName(p.type)}</Pill>
                    <ExampleTag show={p.example} />
                  </>
                }
                detail={a ? `${a.title}. ${a.detail}` : "Nothing drafted for this partner yet."}
              >
                {!a && scope.boss && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      s.partnerChange(p.type, `Drafted an agreement for ${p.name}`, (d) => {
                        d.partners.items.unshift({
                          id: uid(),
                          type: p.type,
                          set: "agreements",
                          title: `Partner agreement, ${p.name}`,
                          detail: `${p.plan || typeName(p.type)}, 12 months`,
                          status: "draft",
                          partnerId: p.id,
                          at: nowIso(),
                        });
                      })
                    }
                  >
                    Draft agreement
                  </Button>
                )}
              </Row>
            );
          })}
        </ul>
      )}
    </Glass>
  );
}

export function Overview({ scope }: { scope: Scope }) {
  const s = useBoss();
  const go = useGo();
  const m = scope.module;
  const cash = (n: number) => money(n, s.currency, true);
  const all = s.partners.partners.filter((p) => scope.types.includes(p.type));
  const active = all.filter((p) => p.stage === "active");
  const waiting = s.partners.requests.filter((r) => scope.types.includes(r.type) && isWaiting(r));
  const sum = (f: (p: Partner) => number) => active.reduce((n, p) => n + f(p), 0);
  const joining = all.filter((p) => JOINING.slice(0, 3).includes(p.stage)).length;
  const pages = (kind: string) =>
    m.subs.find((p) => p.blocks.some((b) => b.kind === kind))?.id ?? m.subs[0]?.id ?? "";
  const approvals = m.type ? `${m.id}/${pages("requests")}` : "hub/approvals";
  const events = partnerEvents(s.events, scope).slice(0, 5);
  const top = [...active].sort((a, b) => b.sales - a.sales).slice(0, 5);
  return (
    <div className="space-y-4">
      {!s.partners.partners.length && !s.examples && scope.boss && (
        <Empty action={<Button onClick={() => s.setExamples(true)}>Show example records</Button>}>
          No partners yet. Add the first application, or switch example records on to see every
          page filled in. You can remove them again in one press.
        </Empty>
      )}
      <div className="grid grid-cols-2 gap-3 @xl:gap-4 @4xl:grid-cols-4">
        <Slab
          name="Active partners"
          value={active.length}
          view={m.type ? `${m.id}/${pages("apply")}` : "partners/all"}
          slab="var(--lime)"
          ink="var(--navy)"
          facts={[
            ["Joining", joining],
            ["Suspended", all.filter((p) => p.stage === "suspended").length],
          ]}
        />
        <Slab
          name="Waiting for a decision"
          value={waiting.length}
          view={approvals}
          slab="var(--mint)"
          ink="var(--navy)"
          facts={[
            ["At the partner desk", waiting.filter((r) => r.status === "ayra").length],
            ["With the Boss", waiting.filter((r) => r.status === "boss").length],
          ]}
        />
        <Slab
          name="Sales through partners"
          value={<span className="text-[0.72em]">{cash(sum((p) => p.sales))}</span>}
          view={`${m.id}/${pages("analytics")}`}
          slab="var(--offwhite)"
          ink="var(--navy)"
          facts={[
            ["Customers", sum((p) => p.customers)],
            ["Earned by partners", cash(sum((p) => p.earned))],
          ]}
        />
        <Slab
          name="In wallets"
          value={<span className="text-[0.72em]">{cash(sum((p) => p.wallet))}</span>}
          view="hub/wallet"
          slab="var(--charcoal)"
          ink="var(--offwhite)"
          facts={[
            [
              "Payouts waiting",
              s.partners.items.filter(
                (i) => i.set === "payouts" && i.wait && scope.types.includes(i.type),
              ).length,
            ],
          ]}
        />
      </div>

      <section className="glass flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl p-5">
        <AyraFace className="size-14 shrink-0" />
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="text-lg font-semibold">Connected to AYRA</h3>
          <p className="mt-0.5 mb-3 max-w-[62ch] text-sm text-muted-foreground">
            {m.type
              ? `Every request from the ${m.short} dashboard goes to AYRA. She sends the critical ones to the Boss and brings his decision back here.`
              : "All six partner dashboards send their requests to AYRA. She sends the critical ones to the Boss and brings his decision back to the dashboard that asked."}
          </p>
          <RouteTrack />
        </div>
        <Button variant="lime" onClick={() => go(approvals)}>
          {waiting.length ? `See ${waiting.length} waiting` : "Open approvals"}
        </Button>
      </section>

      {!m.type && scope.boss && (
        <nav aria-label="Partner dashboards" className="glass rounded-2xl px-3 py-5 @3xl:px-5">
          <ul className="grid grid-cols-3 gap-y-5 @3xl:grid-cols-6">
            {TYPES.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => go(t.id)}
                  className="group flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl py-1"
                >
                  <img
                    src={t.module.icon}
                    alt=""
                    className="size-16 object-contain drop-shadow-[0_12px_10px_oklch(0.08_0.03_264/70%)] transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:scale-105"
                  />
                  <span className="text-sm font-medium">{t.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {all.filter((p) => p.type === t.id && p.stage === "active").length} active
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="grid gap-4 @3xl:grid-cols-2">
        <Glass title="Top partners">
          {top.length ? (
            <ul>
              {top.map((p) => (
                <Row
                  key={p.id}
                  lead={<Monogram name={p.name} />}
                  title={p.name}
                  tag={<ExampleTag show={p.example} />}
                  detail={[scope.many ? typeName(p.type) : "", p.region]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <span className="text-lg font-medium">{cash(p.sales)}</span>
                </Row>
              ))}
            </ul>
          ) : (
            <Empty>Active partners are ranked here by their sales.</Empty>
          )}
        </Glass>
        <Glass title="Latest activity">
          {events.length ? (
            <EventList events={events} />
          ) : (
            <Empty>What happens on this dashboard appears here as it happens.</Empty>
          )}
        </Glass>
      </div>
    </div>
  );
}
