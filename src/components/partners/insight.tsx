import { Download } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dayTime, money, nowIso } from "@/lib/boss/fmt";
import { useBoss } from "@/lib/boss/store";
import type { BossEvent } from "@/lib/boss/types";
import { typeName, TYPES } from "@/lib/partners/modules";
import { amountText, isWaiting, kindName } from "@/lib/partners/rules";
import { SETS, stepOf } from "@/lib/partners/sets";
import type { PartnerType } from "@/lib/partners/types";

import { Choice, Empty, Glass, Pill, Row } from "../boss/kit";
import { EventList, saveCsv } from "../boss/views/reports";
import type { Scope } from "./page";

/** The history lines a viewer may see: a partner only those of their own dashboard. */
export function partnerEvents(events: BossEvent[], scope: Pick<Scope, "types" | "boss">) {
  return events.filter(
    (e) =>
      e.module === "partners" &&
      (e.scope ? scope.types.includes(e.scope as PartnerType) : scope.boss),
  );
}

function Bars({ rows }: { rows: { name: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{r.name}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{r.text}</span>
          </div>
          <div className="well mt-1.5 h-2.5 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-mint transition-[width] duration-500"
              style={{ width: `${Math.round((r.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Figure({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <div className="glass min-w-0 rounded-2xl p-5">
      <p className="text-sm text-muted-foreground">{name}</p>
      <p className="numeral mt-4 text-5xl">{value}</p>
      <p className="mt-3 text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

export function Analytics({ scope }: { scope: Scope }) {
  const s = useBoss();
  const cash = (n: number) => money(n, s.currency, true);
  const all = s.partners.partners.filter((p) => scope.types.includes(p.type));
  const active = all.filter((p) => p.stage === "active");
  const sales = active.reduce((n, p) => n + p.sales, 0);
  const decided = s.partners.requests.filter((r) => scope.types.includes(r.type) && !isWaiting(r));
  const yes = decided.filter((r) => r.status === "approved").length;
  const items = s.partners.items.filter((i) => scope.types.includes(i.type));
  if (!all.length) {
    return <Empty>Numbers appear here once this dashboard has partners.</Empty>;
  }
  const kinds = Object.values(SETS)
    .map((d) => ({ name: d.title, value: items.filter((i) => i.set === d.id).length }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 @2xl:grid-cols-3">
        <Figure
          name="Applications that became partners"
          value={`${Math.round((active.length / all.length) * 100)}%`}
          note={`${active.length} active out of ${all.length} who applied`}
        />
        <Figure
          name="Average sales per active partner"
          value={cash(active.length ? sales / active.length : 0)}
          note={`${cash(sales)} in all`}
        />
        <Figure
          name="Requests approved"
          value={decided.length ? `${Math.round((yes / decided.length) * 100)}%` : "0"}
          note={
            decided.length ? `${yes} of ${decided.length} decided so far` : "No request decided yet"
          }
        />
      </div>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Glass title="Sales by partner">
          {active.length ? (
            <Bars
              rows={[...active]
                .sort((a, b) => b.sales - a.sales)
                .slice(0, 6)
                .map((p) => ({ name: p.name, value: p.sales, text: cash(p.sales) }))}
            />
          ) : (
            <Empty>No active partner yet.</Empty>
          )}
        </Glass>
        {scope.many ? (
          <Glass title="Sales by dashboard">
            <Bars
              rows={scope.types.map((t) => {
                const v = active.filter((p) => p.type === t).reduce((n, p) => n + p.sales, 0);
                return { name: typeName(t), value: v, text: cash(v) };
              })}
            />
          </Glass>
        ) : (
          <Glass title="Records on this dashboard">
            {kinds.length ? (
              <Bars rows={kinds.map((k) => ({ ...k, text: String(k.value) }))} />
            ) : (
              <Empty>Records added on the other pages are counted here.</Empty>
            )}
          </Glass>
        )}
      </div>
    </div>
  );
}

export function Activity({ scope }: { scope: Scope }) {
  const events = useBoss((s) => s.events);
  const list = partnerEvents(events, scope).slice(0, 40);
  return (
    <Glass title="Partner activity" note="The newest 40 things partners and the partner desk did.">
      {list.length ? (
        <EventList events={list} />
      ) : (
        <Empty>Applications, checks, requests and decisions appear here as they happen.</Empty>
      )}
    </Glass>
  );
}

const eventRows = (events: BossEvent[]) => [
  ["When", "Who", "Dashboard", "What happened", "Level"],
  ...events.map((e) => [
    dayTime(e.at),
    e.actor,
    e.scope ? typeName(e.scope) : "All",
    e.text,
    e.level,
  ]),
];

export function Audit({ scope }: { scope: Scope }) {
  const events = useBoss((s) => s.events);
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "important">("all");
  const all = partnerEvents(events, scope);
  const list = all.filter(
    (e) =>
      (show === "all" || e.level !== "info") &&
      `${e.text} ${e.actor}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <Glass
      title="Activity & audit history"
      note="Every change to partner records, with who made it. Nothing here can be edited."
      action={
        <Button
          size="sm"
          variant="secondary"
          disabled={!list.length}
          onClick={() => saveCsv("partner-audit", eventRows(list))}
        >
          <Download /> Download
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search the history"
          aria-label="Search the history"
          className="max-w-xs min-w-40 flex-1"
        />
        <Choice
          small
          label="Which lines"
          value={show}
          onChange={setShow}
          options={[
            { id: "all", name: `All ${all.length}` },
            { id: "important", name: "Important only" },
          ]}
        />
      </div>
      {list.length ? (
        <EventList events={list.slice(0, 200)} />
      ) : (
        <Empty>
          {all.length ? "No line matches." : "The history starts with the first change."}
        </Empty>
      )}
    </Glass>
  );
}

export function Notifications({ scope }: { scope: Scope }) {
  const { events, partners, quiet } = useBoss();
  const list = partnerEvents(events, scope)
    .filter((e) => e.level !== "info")
    .slice(0, 60);
  const fresh = list.filter((e) => e.at > partners.seenAt).length;
  return (
    <Glass
      title="Notifications"
      note={fresh ? `${fresh} new since you last looked.` : "You have seen everything."}
      action={
        <Button
          size="sm"
          variant="secondary"
          disabled={!fresh}
          onClick={() => quiet((s) => void (s.partners.seenAt = nowIso()))}
        >
          Mark all as read
        </Button>
      }
    >
      {list.length === 0 ? (
        <Empty>Decisions, requests sent to the Boss and suspensions are announced here.</Empty>
      ) : (
        <ul>
          {list.map((e) => (
            <Row
              key={e.id}
              title={e.text}
              tag={
                <>
                  {e.at > partners.seenAt && <Pill tone="lime">New</Pill>}
                  {e.scope && scope.many && <Pill>{typeName(e.scope)}</Pill>}
                </>
              }
              detail={`${e.actor}, ${dayTime(e.at)}`}
            />
          ))}
        </ul>
      )}
    </Glass>
  );
}

export function Reports({ scope }: { scope: Scope }) {
  const s = useBoss();
  const cash = (n: number) => money(n, s.currency);
  const ps = s.partners.partners.filter((p) => scope.types.includes(p.type));
  const rs = s.partners.requests.filter((r) => scope.types.includes(r.type));
  const items = (set: string) =>
    s.partners.items.filter((i) => i.set === set && scope.types.includes(i.type));
  const name = (id: string | undefined) => ps.find((p) => p.id === id)?.name ?? "";
  const itemRows = (set: string) => {
    const def = SETS[set];
    return [
      ["Dashboard", "Title", "Detail", "Partner", "Step", "Amount"],
      ...items(set).map((i) => [
        typeName(i.type),
        i.title,
        i.detail,
        name(i.partnerId),
        def ? stepOf(def, i.status).name : i.status,
        amountText(i, cash),
      ]),
    ];
  };
  const reports = [
    {
      id: "partners",
      name: "Partner list",
      line: `${ps.filter((p) => p.stage === "active").length} active, ${ps.length} in all`,
      rows: () => [
        ["Type", "Name", "Contact", "Email", "Phone", "Area", "Plan", "Stage", "Sales", "Wallet"],
        ...ps.map((p) => [
          typeName(p.type),
          p.name,
          p.contact,
          p.email,
          p.phone,
          p.region,
          p.plan,
          p.stage,
          String(p.sales),
          String(p.wallet),
        ]),
      ],
      count: ps.length,
    },
    {
      id: "requests",
      name: "Requests and decisions",
      line: `${rs.filter(isWaiting).length} waiting, ${rs.filter((r) => r.by === "Boss").length} decided by the Boss`,
      rows: () => [
        ["Dashboard", "About", "Request", "Amount", "Status", "Decided by", "Decided on", "Note"],
        ...rs.map((r) => [
          typeName(r.type),
          kindName(r.kind),
          r.title,
          r.amount === undefined ? "" : String(r.amount),
          r.status,
          r.by ?? "",
          r.decidedAt ? dayTime(r.decidedAt) : "",
          r.note,
        ]),
      ],
      count: rs.length,
    },
    ...["commissions", "payouts", "agreements", "tickets"].map((set) => ({
      id: set,
      name: `${SETS[set]?.title ?? set} report`,
      line: `${items(set).length} records`,
      rows: () => itemRows(set),
      count: items(set).length,
    })),
  ];
  return (
    <div className="space-y-4">
      <Glass title="Reports" note="Each report downloads as a spreadsheet file.">
        <ul>
          {reports.map((r) => (
            <Row key={r.id} title={r.name} detail={r.line}>
              <Button
                size="sm"
                variant="secondary"
                disabled={!r.count}
                onClick={() => saveCsv(`partner-${r.id}`, r.rows())}
              >
                <Download /> Download
              </Button>
            </Row>
          ))}
        </ul>
      </Glass>
      {scope.many && (
        <Glass title="Totals by dashboard">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left">
              <thead className="text-sm text-muted-foreground">
                <tr>
                  {["Dashboard", "Active", "Sales", "Earned", "In wallets"].map((h, i) => (
                    <th key={h} className={`pb-2 font-medium ${i ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TYPES.filter((t) => scope.types.includes(t.id)).map((t) => {
                  const mine = ps.filter((p) => p.type === t.id && p.stage === "active");
                  const sum = (f: (p: (typeof mine)[number]) => number) =>
                    cash(mine.reduce((n, p) => n + f(p), 0));
                  return (
                    <tr key={t.id} className="border-t">
                      <td className="py-3 font-medium">{t.name}</td>
                      <td className="py-3 text-right">{mine.length}</td>
                      <td className="py-3 text-right">{sum((p) => p.sales)}</td>
                      <td className="py-3 text-right">{sum((p) => p.earned)}</td>
                      <td className="py-3 text-right">{sum((p) => p.wallet)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Glass>
      )}
    </div>
  );
}
