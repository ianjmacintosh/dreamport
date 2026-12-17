import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";

import Button from "../Button";
import TextInput from "../TextInput";

import "./SignUpPanel.css";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** An address typed into a `SignUpPanel`, for `/login` to prefill. */
    email?: string;
  }
}

/**
 * The landing page's sign-up form on its "Fog" panel (#300). It doesn't
 * sign in by itself: the email carries over to `/login`, which runs the
 * Turnstile challenge and sends the code.
 */
export function SignUpPanel() {
  const id = useId();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void navigate({ to: "/login", state: { email } });
  }

  return (
    <form className="sign-up-panel" onSubmit={submit}>
      <div className="field-row">
        <TextInput
          id={id}
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Button type="submit" variant="sky">
          Start Free
        </Button>
      </div>
      <p className="sign-up-panel-help">
        Create your account, verify your email, and start building.
      </p>
    </form>
  );
}

export default SignUpPanel;
