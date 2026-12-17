import { createFileRoute, redirect } from "@tanstack/react-router";

import DreamSequenceRow, { type Mockup } from "../components/DreamSequenceRow";
import HeroVideo from "../components/HeroVideo";
import Link from "../components/Link";
import SignUpPanel from "../components/SignUpPanel";
import StarChartFooter from "../components/StarChartFooter";

import "./index.css";

// The page's words, all in one place (#300). In running text, domain terms
// (path, milestone, tag, idea…) are lowercase; names like Dream Sequence and
// Real Talk keep their capitals.

const HERO_TITLE = "It was all a dream.";
const HERO_INTRO =
  "Every product you love started as an idea. Then something happened: they started building. Dreamport is a free platform where you can store your ideas and grow them into real world success stories. By following conventional paths to success (or building your own) with worksheets and milestones, you'll always have an answer for “Now what?” The best time to start is now.";

const FEATURES = [
  {
    title: "Capture ideas",
    body: "Track all your ideas as they come, organize them, come back to them and refine them whenever you want.",
  },
  {
    title: "Paths",
    body: "Instead of aimlessly wandering around or letting your ideas sit lingering, you can give your product ideas as much or as little structure as you want to get them shipped and solving real world problems.",
  },
];

const DREAM_SEQUENCE_HEADING = "Dream Sequence, our free path";
/** The pitch from Dream Sequence's trailhead (`app_.paths_.$pathId.tsx`). */
const DREAM_SEQUENCE_LEDE = [
  "Follow our “Dream Sequence” path to take your product all the way from a rough idea to a profitable success.",
  "Start simple by describing your product and the problem it solves, adapt as you learn more about your audience and their problem with guided exercises, and use that knowledge to make better decisions.",
  "Instead of spending months building something and hoping someone will want to buy it, Dream Sequence bakes pricing into the product from the start. When you finish the last step, you'll have a product people love and a sustainable path to growth.",
];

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
        intro={
          <p>
            {HERO_INTRO} <Link href="/login">Start now</Link>.
          </p>
        }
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
          {DREAM_SEQUENCE_LEDE.map((p) => (
            <p key={p} className="landing-lede">
              {p}
            </p>
          ))}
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
