import { ChevronRight } from "lucide-react";
import { Fragment, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ago, dayTime, money } from "@/lib/boss/fmt";
import { useGo } from "@/lib/boss/nav";
import { useBoss } from "@/lib/boss/store";
import { typeName } from "@/lib/partners/modules";
import { isWaiting, kindName, KINDS } from "@/lib/partners/rules";
import type { PartnerRequest, RequestKind, RequestStatus } from "@/lib/partners/types";
import { cn } from "@/lib/utils";

import {
  Choice,
  Empty,
  ExampleTag,
  FormDialog,
  Glass,
  Pill,
  SwitchRow,
  type Tone,
} from "../boss/kit";
import type { Scope } from "./page";

export const STATUS: Record<RequestStatus, { name: string; tone: Tone }> = {
  ayra: { name: "At the partner desk", tone: "lime" },
  boss: { name: "With the Boss", tone: "iris" },
  approved: { name: "Approved", tone: "mint" },
  rejected: { name: "Rejected", tone: "red" },
  changes: { name: "Changes asked", tone: "iris" },
};

/** The road every request takes: dashboard, AYRA, whoever decides, and back again. */
export function RouteTrack({ r }: { r?: PartnerRequest }) {
  const decider = !r
    ? "Boss, if critical"
    : r.status === "boss" || r.by === "Boss"
      ? "Boss"
      : "Partner desk";
  const steps = [
    r ? `${typeName(r.type)} dashboard` : "Dashboard",
    "AYRA",
    decider,
    "Back to dashboard",
  ];
  const at = !r ? -1 : isWaiting(r) ? 2 : 3;
  return (
    <ol
      aria-label="Approval route"
      className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm"
    >
      {steps.map((name, i) => (
        <Fragment key={name}>
          {i > 0 && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          <li
            aria-current={i === at ? "step" : undefined}
            className={cn(
              "rounded-full px-2.5 py-0.5 font-medium whitespace-nowrap",
              i === at && at < 3
                ? "bg-lime text-ink"
                : i <= at || at === -1
                  ? "bg-mint/18 text-mint"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {name}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

function Ask({ scope, registrations }: { scope: Scope; registrations: boolean }) {
  const ask = useBoss((s) => s.partnerAsk);
  const first = scope.types[0];
  if (registrations || !first) return null;
  return (
    <FormDialog
      title="New approval request"
      description="AYRA reads it and sends it to the Boss only when it is critical."
      submit="Send to AYRA"
      trigger={
        <Button size="sm" variant="secondary">
          New request
        </Button>
      }
      fields={[
        { name: "title", label: "What needs a decision", required: true },
        ...(scope.many
          ? [
              {
                name: "type",
                label: "Dashboard",
                type: "select" as const,
                options: scope.types.map((t) => ({ value: t, label: typeName(t) })),
              },
            ]
          : []),
        {
          name: "kind",
          label: "About",
          type: "select",
          value: "other",
          options: KINDS.filter((k) => k.id !== "registration").map((k) => ({
            value: k.id,
            label: k.name,
          })),
        },
        { name: "amount", label: "Amount, if it involves money", type: "number" },
        { name: "detail", label: "Why", type: "textarea" },
      ]}
      onSubmit={(v) =>
        ask({
          type: scope.types.find((t) => t === v["type"]) ?? first,
          kind: (v["kind"] as RequestKind) || "other",
          title: v["title"] ?? "",
          detail: v["detail"] ?? "",
          ...(v["amount"] ? { amount: Number(v["amount"]) } : {}),
        })
      }
    />
  );
}

export function Requests({
  scope,
  registrations,
  rules,
}: {
  scope: Scope;
  registrations: boolean;
  rules: boolean;
}) {
  const s = useBoss();
  const go = useGo();
  const [show, setShow] = useState<"waiting" | "decided">("waiting");
  const all = s.partners.requests.filter(
    (r) => scope.types.includes(r.type) && (!registrations || r.kind === "registration"),
  );
  const waiting = all.filter(isWaiting);
  const decided = all
    .filter((r) => !isWaiting(r))
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""));
  const shown = show === "waiting" ? waiting : decided;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choice
          label="Requests"
          value={show}
          onChange={setShow}
          options={[
            { id: "waiting", name: `Waiting ${waiting.length}` },
            { id: "decided", name: `Decided ${decided.length}` },
          ]}
        />
        <Ask scope={scope} registrations={registrations} />
      </div>
      {shown.length === 0 && (
        <Empty>
          {show === "waiting"
            ? "Nothing is waiting. Requests from the dashboards arrive here through AYRA."
            : "Decisions will be listed here, each with who decided and why."}
        </Empty>
      )}
      {shown.map((r) => (
        <article key={r.id} className="glass rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1 basis-60">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].name}</Pill>
                <Pill>{kindName(r.kind)}</Pill>
                {scope.many && <Pill>{typeName(r.type)}</Pill>}
                <ExampleTag show={r.example} />
              </div>
              <h3 className="mt-3 text-xl font-semibold break-words">{r.title}</h3>
              {r.detail && <p className="mt-1.5 max-w-[60ch] text-muted-foreground">{r.detail}</p>}
              <p className="mt-2 text-sm text-muted-foreground">
                From {r.from}, {ago(r.createdAt)}
              </p>
            </div>
            {r.amount !== undefined && (
              <p className="text-4xl font-medium tracking-tighter">{money(r.amount, s.currency)}</p>
            )}
          </div>
          <div className="mt-4">
            <RouteTrack r={r} />
          </div>
          {!isWaiting(r) && (
            <p className="mt-3 text-sm text-muted-foreground">
              {r.by === "Boss"
                ? "Decided by the Boss, returned by AYRA"
                : "Decided at the partner desk"}
              {r.decidedAt && `, ${dayTime(r.decidedAt)}`}
              {r.note && <span className="mt-1 block text-foreground">{r.note}</span>}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2.5 empty:hidden">
            {r.status === "ayra" && scope.boss && (
              <>
                <Button onClick={() => s.partnerDecide(r.id, "approved", "")}>Approve</Button>
                <FormDialog
                  title="Ask for changes"
                  description={r.title}
                  submit="Send back"
                  trigger={<Button variant="secondary">Ask for changes</Button>}
                  fields={[
                    { name: "note", label: "What should change", type: "textarea", required: true },
                  ]}
                  onSubmit={(v) => s.partnerDecide(r.id, "changes", v["note"] ?? "")}
                />
                <FormDialog
                  title="Reject this request"
                  description={r.title}
                  submit="Reject"
                  trigger={<Button variant="destructive">Reject</Button>}
                  fields={[
                    { name: "note", label: "Reason, kept in the records", type: "textarea" },
                  ]}
                  onSubmit={(v) => s.partnerDecide(r.id, "rejected", v["note"] ?? "")}
                />
              </>
            )}
            {r.status === "boss" && scope.boss && (
              <Button variant="secondary" onClick={() => go("approvals/pending")}>
                Decide in the Approvals Center
              </Button>
            )}
            {isWaiting(r) && !scope.boss && (
              <p className="text-sm text-muted-foreground">
                {r.status === "boss"
                  ? "AYRA sent this to the Boss. The answer comes back here."
                  : "AYRA placed this at the partner desk. The answer comes back here."}
              </p>
            )}
            {r.status === "changes" && (
              <Button variant="secondary" onClick={() => s.partnerResend(r.id)}>
                Send again
              </Button>
            )}
          </div>
        </article>
      ))}
      {rules && scope.boss && <Rules />}
    </div>
  );
}

function Rules() {
  const { partners, currency, change } = useBoss();
  const [limit, setLimit] = useState(String(partners.limit));
  const save = () => {
    const n = Math.max(0, Math.round(Number(limit) || 0));
    setLimit(String(n));
    if (n === partners.limit) return;
    change(
      "partners",
      n
        ? `Money requests of ${money(n, currency)} or more now go to the Boss`
        : "Money requests no longer go to the Boss because of their amount",
      (s) => void (s.partners.limit = n),
      "warn",
    );
  };
  return (
    <div className="grid gap-4 @3xl:grid-cols-2">
      <Glass
        title="How AYRA routes requests"
        note="Every dashboard sends its requests to AYRA. Critical ones go to the Boss, and his decision comes back through AYRA to the dashboard that asked."
      >
        <RouteTrack />
        <div className="mt-5 grid max-w-xs gap-1.5">
          <Label htmlFor="partner-limit">Money requests go to the Boss from</Label>
          <Input
            id="partner-limit"
            type="number"
            min="0"
            inputMode="numeric"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
          <p className="text-sm text-muted-foreground">
            Now {money(partners.limit, currency)}. Use 0 to switch this off.
          </p>
        </div>
      </Glass>
      <Glass title="Always goes to the Boss" note="Whatever the amount.">
        <ul>
          {KINDS.map((k) => (
            <SwitchRow
              key={k.id}
              title={k.name}
              on={partners.always[k.id]}
              onChange={(on) =>
                change(
                  "partners",
                  `${k.name} requests ${on ? "now always go to the Boss" : "can be decided at the partner desk"}`,
                  (s) => void (s.partners.always[k.id] = on),
                  "warn",
                )
              }
            />
          ))}
        </ul>
      </Glass>
    </div>
  );
}
