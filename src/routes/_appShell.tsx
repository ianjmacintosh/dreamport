import {
  createFileRoute,
  Outlet,
  redirect,
  useLocation,
  useMatches,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";

import AppNav from "../components/AppNav";
import Breadcrumbs from "../components/Breadcrumbs";
import StarChartFooter from "../components/StarChartFooter";
import { useSignOut } from "../utils/use-sign-out";

type Me = {
  email: string;
  /** Whether the User is a Guide (#190): Publish, Open and Close are theirs. */
  guide: boolean;
};

/**
 * What `/api/me` said when this shell was entered. A move between pages
 * inside the shell reuses it instead of waiting on `/api/me` again, which
 * held every page's own fetch behind a whole extra request (#255); the
 * layout rechecks the session after the page shows instead.
 */
let me: Me | null = null;

/**
 * The shell every signed-in page (`/app`, `/app/settings`, …) renders
 * inside of: `AppNav` up top, a footer at the bottom, same as `_withFooter`
 * does for the signed-out marketing pages — but with `AppNav` instead of
 * `Header`, since a signed-in page shows who you are and a way out, not a
 * "Log In" button (#90 Q2/design-decisions.md), and the small
 * `StarChartFooter` (#301).
 *
 * The `/api/me` guard that used to live separately in `/app` and
 * `/app/settings` moves up here — both pages needed it, and `AppNav` needs
 * the email either way, so one check replaces the two duplicate ones. Same
 * UX-affordance-only caveat as before: `/api/me` checks the session on
 * the server on its own, so this redirect is never the security
 * boundary, and anything short of a clean 200 (no session, offline, a
 * transient error) bounces to `/login` rather than a dead-end error screen.
 *
 * The signed-out pages (`/`, `/about`, `/privacy`, `/terms`, `/login`)
 * render under `_withFooter` instead, which shows this same `AppNav` and
 * small `StarChartFooter` when it finds a session, without the redirect (#121).
 */
export const Route = createFileRoute("/_appShell")({
  // The placeholder belongs inside the layout, not in place of it.
  pendingComponent: () => null,
  beforeLoad: async ({ location, cause }) => {
    // `/app`'s own beforeLoad also needs its Products list. TanStack
    // Router's beforeLoad chain runs parent-then-child in sequence, not in
    // parallel — awaiting this layout's own `/api/me` call before `/app`'s
    // beforeLoad even started would serialize the two requests, undoing the
    // deliberate `Promise.all` optimization the single-route version of
    // this code used to have. Kicking the products fetch off here instead,
    // ahead of the `/api/me` await below, keeps them concurrent; `/app`
    // then just awaits the pending promise handed down through context
    // rather than starting a fresh request. Gated to `/app` specifically —
    // `/app/settings` has no use for it and shouldn't pay for the fetch.
    const productsPromise =
      location.pathname === "/app"
        ? fetch("/api/products").catch(() => null)
        : null;

    if (cause === "stay" && me) {
      return { ...me, productsPromise };
    }

    const res = await fetch("/api/me").catch(() => null);
    if (!res || !res.ok) {
      me = null;
      // Back here once signed in (#205); `/app` is where sign-in goes anyway.
      throw redirect({
        to: "/login",
        search: location.href === "/app" ? {} : { redirect: location.href },
      });
    }
    me = (await res.json()) as Me;
    return { ...me, productsPromise };
  },
  component: AppShellLayout,
});

function AppShellLayout() {
  const { email } = Route.useRouteContext();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const loading = useRouterState({ select: (s) => s.status === "pending" });
  // The page that has landed, not the one on its way: on a move out of the
  // shell (signing out, say) the pending location is no page of ours.
  const landed = useRouterState({ select: (s) => s.resolvedLocation });
  const landedPath = landed?.pathname;
  const signedOutElsewhere = useEffectEvent(() => {
    me = null;
    void navigate({ to: "/login", search: { redirect: landed?.href } });
  });
  // The recheck `beforeLoad` skips on a move inside the shell. Only a 401
  // signs the User out here: offline mid-visit keeps the page they're on.
  useEffect(() => {
    if (!landedPath) return;
    let current = true;
    void fetch("/api/me")
      .then((res) => {
        if (current && res.status === 401) signedOutElsewhere();
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [landedPath]);
  // Sign-out used to be its own button on `/app/settings` (#26); it moved
  // to `AppNav` so every signed-in page carries the same way out.
  const { signOut, error } = useSignOut();
  // A nested page names its own trail (`breadcrumbs`) in its route context,
  // or in its loader data when a loader fetches what the trail names; drawn
  // here so the band sits under `AppNav`, outside <main> (#109).
  const breadcrumbs = useMatches({
    select: (matches) => {
      const match = matches[matches.length - 1];
      if (match?.loaderData && "breadcrumbs" in match.loaderData) {
        return match.loaderData.breadcrumbs;
      }
      return match?.context && "breadcrumbs" in match.context
        ? match.context.breadcrumbs
        : undefined;
    },
  });

  return (
    <>
      {/* One #root grid row for the bar and its band, so <main> keeps the
          stretching row. */}
      <div>
        <AppNav
          email={email}
          onLogout={() => void signOut()}
          pathname={pathname}
        />
        {breadcrumbs && <Breadcrumbs {...breadcrumbs} />}
      </div>
      {error && <p role="alert">{error}</p>}
      {/* `aria-busy` also turns on the busy cursor (global.css, #255). */}
      <main aria-busy={loading || undefined}>
        <Outlet />
      </main>
      <StarChartFooter size="small" />
    </>
  );
}
