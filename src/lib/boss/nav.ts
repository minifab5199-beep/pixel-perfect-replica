import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { createContext, useCallback, useContext } from "react";

import { readView, spaceOf, type SpaceId } from "./modules";
import { useBoss } from "./store";
import { tellAyra } from "./voice";

/** Which half of the split workspace a view sits in, so its links stay in that half. */
export const PaneContext = createContext<"main" | "split">("main");

/** Which workspace the shell is showing: the Boss Panel or Partner Management. */
export const SpaceContext = createContext<SpaceId>("boss");

type Where = { v?: string; split?: string };

/** The open page and the page beside it, read from the address of either workspace. */
export function useWhere(): Where {
  const { v, split } = useSearch({ strict: false });
  return { ...(v ? { v } : {}), ...(split ? { split } : {}) };
}

/** Rewrites the address of the workspace the Boss is in, without leaving it. */
export function useStay() {
  const space = useContext(SpaceContext);
  const navigate = useNavigate();
  return useCallback(
    (search: Where) =>
      void (space === "partners"
        ? navigate({ to: "/partners", search })
        : navigate({ to: "/", search })),
    [navigate, space],
  );
}

export function useGo() {
  const pane = useContext(PaneContext);
  const navigate = useNavigate();
  const router = useRouter();
  return useCallback(
    (to: string) => {
      if (to === "browser") {
        void navigate({ to: "/browser", search: { w: "work" } });
        return;
      }
      const space = spaceOf(to);
      const { view } = readView(to, space);
      const path = router.state.location.pathname;
      const here = path === "/partners" ? "/partners" : path === "/" ? "/" : null;
      if (pane === "split" && here) {
        void navigate({ to: here, search: (prev) => ({ ...prev, split: view }) });
        return;
      }
      useBoss.getState().quiet((s) => {
        const tabs = space === "partners" ? s.partners.tabs : s.tabs;
        const id = view.split("/")[0];
        const at = tabs.findIndex((t) => t.split("/")[0] === id);
        if (at === -1) tabs.push(view);
        else tabs[at] = view;
      });
      const target = space === "partners" ? "/partners" : "/";
      if (here === target) void navigate({ to: target, search: (prev) => ({ ...prev, v: view }) });
      else void navigate({ to: target, search: { v: view } });
    },
    [navigate, pane, router],
  );
}

/** Gives AYRA an instruction from anywhere, and makes sure the Boss can see her answer. */
export function useTell() {
  const go = useGo();
  const stay = useStay();
  return useCallback(
    (text: string) => {
      if (window.innerWidth < 900) {
        stay({});
        tellAyra(text);
        return;
      }
      useBoss.getState().quiet((s) => {
        s.prefs.ayraOpen = true;
      });
      tellAyra(text, go);
    },
    [go, stay],
  );
}
