import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { PartnerShell } from "@/components/boss/shell";

const title = "Partner Management | Software Vala";
const description =
  "One place for franchise, reseller, affiliate, distributor, influencer and referral partners, with AYRA routing every approval.";

export const Route = createFileRoute("/partners")({
  // v: the open page. On a phone, no v means AYRA fills the screen. split: the page beside it.
  validateSearch: z.object({
    v: z.string().optional().catch(undefined),
    split: z.string().optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PartnerShell,
});
