import { useRouterState } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** What the `Link` that started this navigation said (#255). */
    pendingTitle?: string;
  }
}

/**
 * The page on its way (#255): what the link the User clicked said, as the
 * h1, then grey blocks until the page's data lands. The router shows it in
 * place of a page that takes more than a moment to load.
 */
export function PagePlaceholder() {
  const title = useRouterState({
    select: (s) => s.location.state.pendingTitle,
  });
  return (
    <div className="page-placeholder" aria-busy="true">
      <h1>{title || " "}</h1>
      <p role="status" className="page-placeholder-status">
        Loading…
      </p>
      <span className="page-placeholder-line" />
      <span className="page-placeholder-line" />
      <span className="page-placeholder-block" />
      <span className="page-placeholder-block" />
      <span className="page-placeholder-block" />
    </div>
  );
}

export default PagePlaceholder;
