import { createFileRoute, redirect } from "@tanstack/react-router";

import DreamSequenceRow, { type Mockup } from "../components/DreamSequenceRow";
import HeroVideo from "../components/HeroVideo";
import Link from "../components/Link";
import SignUpPanel from "../components/SignUpPanel";
import StarChartFooter from "../components/StarChartFooter";

import "./index.css";

// The page's words, all in one place. Placeholder until Ian rewrites them
// (#300). In running text, domain terms (path, milestone, tag, idea…) are
// lowercase; names like Dream Sequence and Real Talk keep their capitals.

const HERO_TITLE = "It was all a dream.";
const HERO_INTRO =
  "Then you wrote it down, broke it into steps, and built it. Dreamport is a free place to put your product ideas in order. Your creativity is the only limit.";

const FEATURES = [
  {
    title: "Write every idea down",
    body: "Give each product its own home. Jot ideas as they come and tag them by topic: pricing, style, staff, distribution.",
  },
  {
    title: "Follow a path",
    body: "Dream Sequence, our free path, takes you from a rough idea to paying customers, with a worksheet for every step.",
  },
  {
    title: "Bring your agent",
    body: "Connect the AI agent you already use. It can read your ideas and fill in a worksheet, and you can undo anything it does.",
  },
];

const DREAM_SEQUENCE_HEADING = "Dream Sequence, our free path";
const DREAM_SEQUENCE_LEDE =
  "Seven milestones from a rough idea to a business that grows.";

const CLOSING_HEADING = "Start your first milestone today.";

/** Dream Sequence's milestones, as the `starter` version in the
 * `milestones` table words them, each with a mockup of that stage. */
const MILESTONES: {
  name: string;
  description: string;
  doneWhen: string;
  mockup: Mockup;
}[] = [
  {
    name: "Rough One-Pager",
    description:
      "Define your product in plain terms, including how it makes money, and what your biggest bet is. You'll refine this later — not with better writing, but with more knowledge.",
    doneWhen:
      "Someone else can read it, say it in their own words, and you agree.",
    mockup: {
      kind: "worksheet",
      tasks: ["Complete the Product Summary"],
      fields: [
        {
          name: "Problem",
          value:
            "Good bread sells out by 9am, and the bakery throws away what's left by 5.",
        },
        {
          name: "Solution",
          value:
            "Customers pre-order bread, get it delivered (on time) the next morning",
        },
      ],
    },
  },
  {
    name: "Real Talk",
    description:
      "Talk with actual humans to learn what you know and what you don't. You're here to listen to the unadulterated context of the problem, so whatever you do, don't describe anything about your solution.",
    doneWhen:
      "The product summary matches the reality your audience consistently describes.",
    mockup: { kind: "chat" },
  },
  {
    name: "Solution Matchmaking",
    description:
      "Show a possible version or prototype of your solution. See what parts of it your audience wants and what they're willing to pay.",
    doneWhen:
      "Your product summary focuses on the features that your audience wants and includes a price your audience is interested in paying.",
    mockup: {
      kind: "worksheet",
      fields: [
        {
          name: "Problem",
          value:
            "Bakeries bake on a guess, and some days most of it gets thrown away.",
        },
        {
          name: "Value Proposition",
          value:
            "Bakers pay me to handle pre-orders, payments, and delivery management.",
        },
        {
          name: "Unfair Advantage",
          value: "I'm friends with most of the major bakers in my area",
        },
        { name: "Costs", value: "Payment processor fees, delivery drivers" },
      ],
    },
  },
  {
    name: "Make It Real",
    description:
      "Build the smallest functioning version of your product (think days or weeks, not months) that still delivers on your promise. It doesn't need to be polished and you can give it some manual help, but you do need to be able to accept real payments and hold up your end of the deal for your new paying customers.",
    doneWhen:
      "Your audience can pay for the solution your product summary shows they want.",
    mockup: { kind: "dashboard" },
  },
  {
    name: "Observe & Refine",
    description:
      "Onboard a small group of paying users. Listen to what they say, but pay closer attention to how easy the product is for them to use, what features they need most, and how they act when it's time to pay. Do not add new features — refine the existing ones.",
    doneWhen:
      "Your customers can independently use your product to solve their problem and are happy to keep paying.",
    mockup: { kind: "analytics" },
  },
  {
    name: "Open Enrollment",
    description:
      "Allow some organic growth and watch if existing users refer friends without prompting. Measure their usage without your onboarding. Ask how disappointed they would be if they could no longer use your product.",
    doneWhen:
      "Customers stick around and at least 40% indicate in surveys they'd be very disappointed if they could not use the product anymore.",
    mockup: { kind: "survey" },
  },
  {
    name: "Growth",
    description:
      "Identify which customers get the most from your product and find more of them, testing and measuring costs for each channel (paid search, partnerships, etc.) one at a time. If your product still requires manual steps, automate what you can. Ensure retention stays consistent.",
    doneWhen:
      "You find a channel that is economically viable, bringing in new customers that can be retained long enough to be profitable.",
    mockup: { kind: "revenue" },
  },
];

export const Route = createFileRoute("/")({
  // Same wait as `_withFooter`'s pages (#255).
  pendingMs: 1000,
  pendingComponent: () => null,
  // A signed-in User has nothing to sign up for: straight to the app (#254).
  beforeLoad: async () => {
    const res = await fetch("/api/me").catch(() => null);
    if (res?.ok) throw redirect({ to: "/app" });
  },
  component: Landing,
});

function Landing() {
  return (
    <>
      <HeroVideo
        bar={
          <>
            <Link href="/" className="wordmark" current={false}>
              Dreamport
            </Link>
            <Link href="/login" className="button button--sky">
              Log In
            </Link>
          </>
        }
        title={HERO_TITLE}
        intro={<p>{HERO_INTRO}</p>}
        action={<SignUpPanel />}
      />
      <main className="landing">
        <section className="landing-features" aria-label="What you can do">
          {FEATURES.map((f) => (
            <article key={f.title}>
              <h2>{f.title}</h2>
              <p>{f.body}</p>
            </article>
          ))}
        </section>
        <section aria-labelledby="dream-sequence">
          <h2 id="dream-sequence" className="landing-heading">
            {DREAM_SEQUENCE_HEADING}
          </h2>
          <p className="landing-lede">{DREAM_SEQUENCE_LEDE}</p>
          <ol className="dream-sequence">
            {MILESTONES.map((m, i) => (
              <DreamSequenceRow key={m.name} number={i + 1} {...m} />
            ))}
          </ol>
        </section>
        <section className="landing-closing" aria-labelledby="closing">
          <h2 id="closing">{CLOSING_HEADING}</h2>
          <SignUpPanel />
        </section>
      </main>
      <StarChartFooter />
    </>
  );
}
