import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";

import Button from "../../components/Button";
import { authClient } from "../../utils/auth-client";
import { withMinimumDuration } from "../_appShell/-path-editor";

/**
 * Where an agent's authorization asks the signed-in User whether to connect
 * it (#278). The layout is the "Plain Sentence" pick from the consent
 * prototype (docs/design-decisions.md). Better Auth sends the browser here
 * with a signed query; the auth client carries it on the answer, and the
 * server replies with where to go next: back to the agent.
 */
export const Route = createFileRoute("/_withFooter/consent")({
  // Signed out (the session ended in between): sign in first, keeping the
  // signed query, and the authorization comes back here afterwards.
  beforeLoad: ({ context }) => {
    if (!context.email) {
      throw redirect({ href: `/login${window.location.search}` });
    }
  },
  // Nothing to approve (no agent in the URL, or one Dreamport doesn't know):
  // there's nothing for the User to do here.
  loader: async () => {
    const agent = await agentAsking();
    if (!agent) throw redirect({ to: "/app" });
    return { agent };
  },
  component: Consent,
});

/** The agent's name, or null when the URL names no client Dreamport knows. */
async function agentAsking(): Promise<string | null> {
  const clientId = new URLSearchParams(window.location.search).get("client_id");
  if (!clientId) return null;
  const { data } = await authClient.oauth2.publicClient({
    query: { client_id: clientId },
  });
  return data?.client_name ?? null;
}

const ANSWER_FAILED = "This request has expired. Go back and connect it again.";

function Consent() {
  const { email } = Route.useRouteContext();
  const { agent } = Route.useLoaderData();
  const [answering, setAnswering] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState("");

  async function answer(accept: boolean) {
    if (answering) return;
    setError("");
    setAnswering(accept ? "allow" : "deny");
    const { error } = await withMinimumDuration(() =>
      authClient.oauth2.consent({ accept }),
    );
    // On success the auth client is already taking the browser back to the
    // agent, so the buttons stay pending until the page goes.
    if (error) {
      setError(ANSWER_FAILED);
      setAnswering(null);
    }
  }

  return (
    <div className="form-shell">
      <h1>Connect {agent}?</h1>
      <p>
        {agent} wants to use Dreamport as <strong>{email}</strong>. It can see
        your Products, Ideas, and Paths, as well as make changes on your behalf.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="button-group button-group--end">
        <Button
          variant="secondary"
          disabled={answering !== null}
          state={answering === "deny" ? "pending" : "ready"}
          onClick={() => void answer(false)}
        >
          <Button.State name="ready">Deny</Button.State>
          <Button.State name="pending">Denying…</Button.State>
        </Button>
        <Button
          disabled={answering !== null}
          state={answering === "allow" ? "pending" : "ready"}
          onClick={() => void answer(true)}
        >
          <Button.State name="ready">Allow</Button.State>
          <Button.State name="pending">Allowing…</Button.State>
        </Button>
      </div>
    </div>
  );
}
