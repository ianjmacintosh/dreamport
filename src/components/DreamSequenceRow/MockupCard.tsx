/**
 * A small mockup of one Dream Sequence stage, told through one example
 * product, "Loaf" (bread delivery). Worksheet mockups are Dreamport's own
 * Product Summary, filled in by the route. The rest are Loaf's own screens
 * at that stage, so they don't claim Dreamport features that don't exist;
 * their fixed numbers live here.
 *
 * Loaf's model: customers pay Loaf $30 for a delivered loaf, the baker gets
 * $15, and Loaf pays drivers ($80 a 4-hour shift, about 20 doorsteps, so
 * about $4 a loaf) and card fees (2.9% + 30¢ = $1.17).
 */
export type Mockup =
  | {
      kind: "worksheet";
      tasks?: string[];
      fields: { name: string; value: string }[];
    }
  | { kind: "chat" }
  | { kind: "dashboard" | "analytics" | "survey" | "revenue" };

type WindowMockup = Exclude<Mockup, { kind: "chat" }>;

/** What each mockup says to assistive tech. */
const LABELS: Record<Mockup["kind"], string> = {
  worksheet: "Example product summary in Dreamport",
  chat: "A conversation between the founder and Rachel Andersen of Fika Bakery about her problem",
  dashboard:
    "Example first version of Loaf: Fika Bakery's dashboard for tomorrow, 24 loaves to bake, a $360 payout at $15 a loaf, driver pickup at 6:00 AM",
  analytics:
    "Example analytics for Loaf: 3 bakeries live, 91% of orders placed without help, weekly preorders rising from 41 to 112 over eight weeks; Fika, Saint Martin and Pan de Este Dia trade places as the biggest week to week",
  survey:
    "Example survey results for Loaf: of 52 customers, 46% would be very disappointed without it, 38% somewhat, 15% not",
  revenue:
    "Example revenue summary for Loaf: in November, 2,000 loaves at $15 each is $30,000, minus $8,000 for 100 driver shifts and $2,340 in card fees, for $19,660 profit, up from $7,864 in September",
};

/** The title in each window's chrome. The chat is a phone, so it has none. */
const TITLES: Record<WindowMockup["kind"], string> = {
  worksheet: "Loaf › Product Summary",
  dashboard: "loaf.app/dashboard",
  analytics: "Loaf · Analytics",
  survey: "Loaf · Survey results",
  revenue: "Loaf · Revenue",
};

/** Real Talk is about listening, so the founder only asks. Ian's words. */
const THREAD: { from: "founder" | "baker"; text: string; time: string }[] = [
  {
    from: "founder",
    text: "Thanks again for taking the time for an interview. I'll be quick. First, how do you handle bread orders? What's hard, what's easy?",
    time: "6:12",
  },
  {
    from: "baker",
    text: "Hard part? Baking a ton of bread at 4 AM knowing there's a good chance I'll have to throw a lot of it away",
    time: "6:20",
  },
  { from: "founder", text: "How do you know how much to bake?", time: "6:21" },
  {
    from: "baker",
    text: "I don't, I guess, but I'm getting better at guessing",
    time: "6:24",
  },
];

/** The baker's own view of tomorrow: 24 loaves × $15 = $360. */
const BAKE_LIST = [
  { item: "White", qty: 14, total: "$210" },
  { item: "Oatmeal Raisin", qty: 6, total: "$90" },
  { item: "18-Grain", qty: 4, total: "$60" },
];

/** Eight weeks of preorders by bakery, stacked bottom to top. */
const BAKERIES = [
  { name: "Fika", color: "#2a0610" },
  { name: "Saint Martin", color: "#2f7fd0" },
  { name: "Pan de Este Dia", color: "#b06a00" },
];
const WEEKLY_ORDERS = [
  [15, 16, 10],
  [20, 14, 14],
  [17, 21, 14],
  [25, 18, 18],
  [22, 27, 21],
  [31, 24, 29],
  [28, 38, 31],
  [41, 33, 38],
];
const WEEK_MAX = Math.max(...WEEKLY_ORDERS.map((w) => w[0] + w[1] + w[2]));

/** 52 customers: 24 / 20 / 8. */
const SURVEY = [
  { answer: "Very disappointed", pct: 46 },
  { answer: "Somewhat disappointed", pct: 38 },
  { answer: "Not disappointed", pct: 15 },
];

/** November: 2,000 loaves on 100 driver shifts. September (800 loaves, 40
 * shifts) made $7,864. */
const NOVEMBER = [
  { line: "2,000 loaves × $15", amount: "$30,000" },
  { line: "Drivers: 100 shifts × $80", amount: "−$8,000" },
  { line: "Card fees: 2,000 × $1.17", amount: "−$2,340" },
];

export function MockupCard({ mockup }: { mockup: Mockup }) {
  const label = LABELS[mockup.kind];
  if (mockup.kind === "chat") {
    return (
      <figure className="mockup mockup--phone" aria-label={label}>
        <ChatThread />
      </figure>
    );
  }
  return (
    <figure className="mockup" data-kind={mockup.kind} aria-label={label}>
      <div className="mockup-chrome" aria-hidden="true">
        <span className="mockup-control mockup-control--menu" />
        <span className="mockup-control mockup-control--minimize" />
        <span className="mockup-control mockup-control--maximize" />
      </div>
      <div className="mockup-body">
        <p className="mockup-crumb">{TITLES[mockup.kind]}</p>
        <MockupBody mockup={mockup} />
      </div>
    </figure>
  );
}

function ChatThread() {
  return (
    <div className="mockup-chat">
      <div className="mockup-chat-head">
        <span className="mockup-chat-avatar" aria-hidden="true">
          R
        </span>
        <span>
          <strong>Rachel Andersen</strong>
          <small>Fika Bakery</small>
        </span>
      </div>
      <ol className="mockup-chat-list">
        {THREAD.map((m, i) => (
          <li key={i} data-from={m.from}>
            <span>{m.text}</span>
            <small>{m.time}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function MockupBody({ mockup }: { mockup: WindowMockup }) {
  switch (mockup.kind) {
    case "worksheet":
      return (
        <>
          {mockup.tasks && (
            <ul className="mockup-tasks">
              {mockup.tasks.map((task) => (
                <li key={task}>
                  <span className="mockup-check" aria-hidden="true" />
                  {task}
                </li>
              ))}
            </ul>
          )}
          {mockup.fields.map((f) => (
            <div key={f.name} className="mockup-field">
              <span className="mockup-key">{f.name}</span>
              <p className="mockup-value">{f.value}</p>
            </div>
          ))}
        </>
      );
    case "dashboard":
      // Plain and Bootstrap-ish on purpose: the founder's first version.
      return (
        <div className="mockup-app" aria-hidden="true">
          <div className="mockup-app-nav">
            <strong>Loaf</strong>
            <span>Fika Bakery · Tomorrow</span>
          </div>
          <div className="mockup-app-stats">
            <div>
              <span>Loaves</span>
              <strong>24</strong>
            </div>
            <div>
              <span>Your payout</span>
              <strong>$360</strong>
            </div>
            <div>
              <span>Driver pickup</span>
              <strong>6:00 AM</strong>
            </div>
          </div>
          <div className="mockup-app-card">
            <p className="mockup-app-heading">Bake list</p>
            {BAKE_LIST.map((b) => (
              <div key={b.item} className="mockup-app-row">
                <span>
                  {b.item} × {b.qty}
                </span>
                <span className="mockup-app-qty">{b.total}</span>
              </div>
            ))}
            <div className="mockup-app-row mockup-app-sum">
              <span>Payout at $15 a loaf</span>
              <span>$360</span>
            </div>
            <span className="mockup-app-button">Print bake list</span>
          </div>
        </div>
      );
    case "analytics":
      return (
        <div className="mockup-stack" aria-hidden="true">
          <div className="mockup-tiles">
            <div>
              <span className="mockup-big">3</span>
              <span>bakeries live</span>
            </div>
            <div>
              <span className="mockup-big">91%</span>
              <span>orders placed without help</span>
            </div>
          </div>
          <p className="mockup-chart-title">Preorders per week, by bakery</p>
          <ul className="mockup-legend">
            {BAKERIES.map((b) => (
              <li key={b.name}>
                <span style={{ background: b.color }} />
                {b.name}
              </li>
            ))}
          </ul>
          <div className="mockup-bars">
            {WEEKLY_ORDERS.map((week, i) => {
              const total = week.reduce((a, b) => a + b, 0);
              return (
                <span
                  key={i}
                  className="mockup-bar"
                  style={{ height: `${(total / WEEK_MAX) * 100}%` }}
                >
                  {i === WEEKLY_ORDERS.length - 1 && <em>{total}</em>}
                  {week.map((n, j) => (
                    <span
                      key={j}
                      style={{ flexGrow: n, background: BAKERIES[j].color }}
                    />
                  ))}
                </span>
              );
            })}
          </div>
          <div className="mockup-axis">
            <span>8 weeks ago</span>
            <span>This week</span>
          </div>
        </div>
      );
    case "survey":
      return (
        <div className="mockup-stack" aria-hidden="true">
          <p className="mockup-chart-title">
            How would you feel if you could no longer use Loaf?
          </p>
          {SURVEY.map((r) => (
            <div key={r.answer} className="mockup-survey-row">
              <span>{r.answer}</span>
              <span className="mockup-survey-track">
                <span style={{ width: `${r.pct}%` }} />
              </span>
              <strong>{r.pct}%</strong>
            </div>
          ))}
          <p className="mockup-note">52 customers</p>
        </div>
      );
    case "revenue":
      return (
        <div className="mockup-stack" aria-hidden="true">
          <div>
            <span className="mockup-big">$19,660</span>
            <span>profit in November · up from $7,864 in September</span>
          </div>
          <table className="mockup-table">
            <tbody>
              {NOVEMBER.map((r) => (
                <tr key={r.line}>
                  <td>{r.line}</td>
                  <td>{r.amount}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Profit</strong>
                </td>
                <td>
                  <strong>$19,660</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      );
  }
}
