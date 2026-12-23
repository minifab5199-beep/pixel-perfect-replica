import type { PartnerModule, PartnerPage } from "@/lib/partners/modules";
import { typesFor } from "@/lib/partners/rules";
import { useBoss } from "@/lib/boss/store";
import type { PartnerType, Viewer } from "@/lib/partners/types";

import { Analytics, Activity, Audit, Notifications, Reports } from "./insight";
import { Apply, Coverage, Directory, Overview, Verify } from "./people";
import { Requests } from "./requests";
import { SetBlock, Wallets } from "./records";

/** Whose records a page shows, and whether the person looking may decide things. */
export type Scope = {
  types: PartnerType[];
  viewer: Viewer;
  boss: boolean;
  many: boolean;
  module: PartnerModule;
};

/** A partner page is a stack of shared blocks, so all six dashboards behave the same. */
export function PartnerPageView({ module, page }: { module: PartnerModule; page: PartnerPage }) {
  const viewer = useBoss((s) => s.partners.viewer);
  const types = module.type ? [module.type] : typesFor(viewer);
  const scope: Scope = { types, viewer, boss: viewer === "boss", many: types.length > 1, module };
  return (
    <div className="space-y-4">
      {page.blocks.map((b, i) => {
        const key = `${b.kind}-${i}`;
        switch (b.kind) {
          case "overview":
            return <Overview key={key} scope={scope} />;
          case "directory":
            return <Directory key={key} scope={scope} />;
          case "apply":
            return <Apply key={key} scope={scope} />;
          case "verify":
            return <Verify key={key} scope={scope} />;
          case "requests":
            return (
              <Requests
                key={key}
                scope={scope}
                registrations={b.only === "registration"}
                rules={b.rules === true}
              />
            );
          case "set":
            return (
              <SetBlock
                key={key}
                scope={scope}
                set={b.set}
                {...(b.title ? { title: b.title } : {})}
              />
            );
          case "wallets":
            return <Wallets key={key} scope={scope} />;
          case "coverage":
            return <Coverage key={key} scope={scope} />;
          case "analytics":
            return <Analytics key={key} scope={scope} />;
          case "activity":
            return <Activity key={key} scope={scope} />;
          case "audit":
            return <Audit key={key} scope={scope} />;
          case "notifications":
            return <Notifications key={key} scope={scope} />;
          case "reports":
            return <Reports key={key} scope={scope} />;
        }
      })}
    </div>
  );
}
