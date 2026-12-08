import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import "@fontsource/funnel-display/700.css";
import "@fontsource-variable/nunito/wght.css";
import "./global.css";
import PagePlaceholder from "./components/PagePlaceholder";
import { routeTree } from "./routeTree.gen";

// A page that takes longer than 150 ms shows `PagePlaceholder` until it
// lands (#255); the router's own 500 ms minimum keeps it from flashing.
const router = createRouter({
  routeTree,
  defaultPendingComponent: PagePlaceholder,
  defaultPendingMs: 150,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
