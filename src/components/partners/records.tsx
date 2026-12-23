import { useState } from "react";

import { Button } from "@/components/ui/button";
import { money, nowIso, uid } from "@/lib/boss/fmt";
import { useBoss } from "@/lib/boss/store";
import { typeName } from "@/lib/partners/modules";
import { amountText } from "@/lib/partners/rules";
import { nextSteps, SETS, stepOf } from "@/lib/partners/sets";
import type { Item, Partner } from "@/lib/partners/types";

import {
  Choice,
  Empty,
  ExampleTag,
  FormDialog,
  Glass,
  Monogram,
  Pill,
  Row,
  SureButton,
  type Field,
} from "../boss/kit";
import type { Scope } from "./page";

const NONE = "none";

function partnerField(partners: Partner[], scope: Scope, required: boolean): Field[] {
  if (!partners.length) return [];
  return [
    {
      name: "partner",
      label: "Partner",
      type: "select",
      options: [
        ...(required ? [] : [{ value: NONE, label: "No specific partner" }]),
        ...partners.map((p) => ({
          value: p.id,
          label: scope.many ? `${p.name}, ${typeName(p.type)}` : p.name,
        })),
      ],
    },
  ];
}

/** One kind of record on a page: a list with its steps, used by every dashboard. */
export function SetBlock({ scope, set, title }: { scope: Scope; set: string; title?: string }) {
  const s = useBoss();
  const [show, setShow] = useState("all");
  const def = SETS[set];
  const first = scope.types[0];
  if (!def || !first) return null;
  const items = s.partners.items.filter((i) => i.set === set && scope.types.includes(i.type));
  const active = s.partners.partners.filter(
    (p) => p.stage === "active" && scope.types.includes(p.type),
  );
  const steps = [...def.steps, ...(def.alt ? [def.alt] : [])];
  const shown = items.filter((i) => show === "all" || i.status === show);
  const cash = (n: number) => money(n, s.currency);
  const total =
    def.amount?.unit === "money" ? items.reduce((n, i) => n + (i.amount ?? 0), 0) : undefined;
  const name = title ?? def.title;
  const start = def.steps[0]?.id ?? "";

  const add = (v: Record<string, string>) => {
    const p = active.find((x) => x.id === v["partner"]);
    const type = p?.type ?? scope.types.find((t) => t === v["type"]) ?? first;
    const item: Item = {
      id: uid(),
      type,
      set,
      title: v["title"] ?? "",
      detail: v["detail"] ?? "",
      status: start,
      ...(v["amount"] ? { amount: Number(v["amount"]) } : {}),
      ...(p ? { partnerId: p.id } : {}),
      at: nowIso(),
    };
    s.partnerChange(type, `Added ${def.noun} "${item.title}"`, (d) => {
      d.partners.items.unshift(item);
    });
  };

  return (
    <Glass
      title={name}
      {...(total ? { note: `${items.length} in all, ${cash(total)} together` } : {})}
      action={
        <FormDialog
          title={`New ${def.noun}`}
          submit={`Add ${def.noun}`}
          trigger={
            <Button size="sm" variant="secondary">
              Add {def.noun}
            </Button>
          }
          fields={[
            { name: "title", label: def.what, required: true },
            { name: "detail", label: def.about },
            ...(def.amount
              ? [{ name: "amount", label: def.amount.label, type: "number" as const }]
              : []),
            ...(scope.many && !active.length
              ? [
                  {
                    name: "type",
                    label: "Dashboard",
                    type: "select" as const,
                    options: scope.types.map((t) => ({ value: t, label: typeName(t) })),
                  },
                ]
              : partnerField(active, scope, scope.many)),
          ]}
          onSubmit={add}
        />
      }
    >
      {items.length > 0 && (
        <div className="mb-4">
          <Choice
            small
            label={`${name} by step`}
            value={show}
            onChange={setShow}
            options={[
              { id: "all", name: `All ${items.length}` },
              ...steps.map((x) => ({
                id: x.id,
                name: `${x.name} ${items.filter((i) => i.status === x.id).length}`,
              })),
            ]}
          />
        </div>
      )}
      {shown.length === 0 ? (
        <Empty>
          {items.length
            ? "Nothing at this step."
            : `No ${name.toLowerCase()} yet. Add the first ${def.noun} to start.`}
        </Empty>
      ) : (
        <ul>
          {shown.map((i) => {
            const step = stepOf(def, i.status);
            const owner = s.partners.partners.find((p) => p.id === i.partnerId);
            return (
              <Row
                key={i.id}
                title={i.title}
                tag={
                  <>
                    <Pill tone={step.tone}>{step.name}</Pill>
                    {i.wait && <Pill tone="iris">Waiting for approval</Pill>}
                    {scope.many && <Pill>{typeName(i.type)}</Pill>}
                    <ExampleTag show={i.example} />
                  </>
                }
                detail={[i.detail, owner?.name].filter(Boolean).join(" · ")}
              >
                {i.amount !== undefined && (
                  <span className="text-lg font-medium">{amountText(i, cash)}</span>
                )}
                {!i.wait &&
                  nextSteps(def, i.status).map((to) => (
                    <Button
                      key={to.id}
                      size="sm"
                      variant={to.id === def.alt?.id ? "ghost" : "secondary"}
                      onClick={() => s.partnerMove(i.id, to.id)}
                    >
                      {to.verb ?? to.name}
                    </Button>
                  ))}
                {!i.wait && (
                  <SureButton
                    aria-label={`Remove ${i.title}`}
                    onSure={() =>
                      s.partnerChange(i.type, `Removed ${def.noun} "${i.title}"`, (d) => {
                        d.partners.items = d.partners.items.filter((x) => x.id !== i.id);
                      })
                    }
                  >
                    Remove
                  </SureButton>
                )}
              </Row>
            );
          })}
        </ul>
      )}
    </Glass>
  );
}

/** What each partner has earned and can take out. A payout is always a request. */
export function Wallets({ scope }: { scope: Scope }) {
  const s = useBoss();
  const cash = (n: number) => money(n, s.currency);
  const list = s.partners.partners
    .filter((p) => p.stage === "active" && scope.types.includes(p.type))
    .sort((a, b) => b.wallet - a.wallet);
  const total = list.reduce((n, p) => n + p.wallet, 0);
  const asked = (id: string) =>
    s.partners.items.some((i) => i.set === "payouts" && i.partnerId === id && i.wait);

  const payout = (p: Partner, v: Record<string, string>) => {
    const amount = Math.min(p.wallet, Math.round(Number(v["amount"]) || 0));
    if (amount <= 0) return;
    const item: Item = {
      id: uid(),
      type: p.type,
      set: "payouts",
      title: `Payout to ${p.name}`,
      detail: v["detail"] || "Bank account on file",
      status: "requested",
      amount,
      partnerId: p.id,
      wait: "paid",
      at: nowIso(),
    };
    s.partnerChange(p.type, `${p.name} asked for a payout of ${cash(amount)}`, (d) => {
      d.partners.items.unshift(item);
    });
    s.partnerAsk({
      type: p.type,
      kind: "payout",
      title: `Pay out: ${p.name}`,
      detail: `${item.detail}. Wallet balance ${cash(p.wallet)}.`,
      amount,
      effect: { type: "item", itemId: item.id, status: "paid" },
    });
  };

  return (
    <Glass
      title="Wallets"
      note={
        list.length
          ? `${cash(total)} waiting in ${list.length} ${list.length === 1 ? "wallet" : "wallets"}. Commissions and rewards land here once checked.`
          : ""
      }
    >
      {list.length === 0 ? (
        <Empty>Wallets appear here when a partner becomes active.</Empty>
      ) : (
        <ul>
          {list.map((p) => (
            <Row
              key={p.id}
              lead={<Monogram name={p.name} />}
              title={p.name}
              tag={
                <>
                  {scope.many && <Pill>{typeName(p.type)}</Pill>}
                  {asked(p.id) && <Pill tone="iris">Payout waiting</Pill>}
                  <ExampleTag show={p.example} />
                </>
              }
              detail={`Earned ${cash(p.earned)} so far`}
            >
              <span className="text-2xl font-medium tracking-tight">{cash(p.wallet)}</span>
              <FormDialog
                title={`Payout to ${p.name}`}
                description={`Up to ${cash(p.wallet)}. AYRA sends large payouts to the Boss first.`}
                submit="Ask for payout"
                trigger={
                  <Button size="sm" variant="secondary" disabled={p.wallet <= 0 || asked(p.id)}>
                    Request payout
                  </Button>
                }
                fields={[
                  {
                    name: "amount",
                    label: "Amount",
                    type: "number",
                    required: true,
                    value: String(p.wallet),
                  },
                  { name: "detail", label: "Bank account or UPI it goes to" },
                ]}
                onSubmit={(v) => payout(p, v)}
              />
            </Row>
          ))}
        </ul>
      )}
    </Glass>
  );
}
