# Design

Taste rules: corrections Ian has made to agents' design work, written down
so the next agent doesn't repeat them. Each rule names its reason. The
comment under it holds the date and Ian's words.

These sit beside, not instead of, AGENTS.md's Design System Discipline and
`docs/design-decisions.md` (binding decisions from sign-offs).

## Color

- **Crimson (`#c8102e`) is a display accent only: the big Dream Sequence
  numerals. Never use it on buttons, form controls, overlays on footage,
  or large backgrounds. Interactive elements use sky (`#8fdcff`) with dark
  text.**
  Why: red reads as danger, and Dreamport is about optimism, triumph and
  the future.
  <!-- 2026-12 (#300): "red feels overloaded with a feeling of danger, while we're trying to instill a sense of optimism and triumph and future"; a crimson wash "makes the whole video look kind of evil"; "The oxblood in the footer is a little weird"; "red for the numbers seems OK" -->

- **Footage keeps its color: raise contrast and saturation, and never lay
  a white wash or a heavy dark overlay over the whole frame. Darken only
  where text sits. Exception: footage clipped inside letters on a dark
  background gets a light white wash (40%) so the letters read.**
  Why: washed-out or darkened footage wastes its dramatic colors.
  <!-- 2026-12 (#300): "It's kind of too light and faded -- I want punchier contrast"; a dark scrim "still feels like we're wasting the dramatic colors" -->

- **Never use eyebrow text, the small uppercase tracked label above a
  heading. Never use an inky navy or purple palette with gold or yellow,
  or off-white newsprint with black and one orange accent. Number only
  real sequences, such as a Path's Milestones, never features.**
  Why: these read as generic SaaS (the orange one as Anthropic's look);
  Dreamport should look unlike every other landing page.
  <!-- 2026-12 (#300 identity rounds): eyebrows "read as SaaS slop"; navy + gold "played out"; newsprint + orange "boring, a cop-out" -->

## Typography

- **Text over a photo or video always sits on a scrim or panel that keeps
  it readable on every frame. Small text (labels, help lines) gets its own
  panel. A text-shadow alone is never enough. When legibility and an
  effect conflict, legibility wins.**
  Why: legibility is critical.
  <!-- 2026-12 (#300): "Legibility is critical"; a hard-shadow treatment: "Illegible"; the footer wordmark "is illegible"; "Quiet is nice because it's readable" -->

- **The nav wordmark reads "Dreamport", with no uppercase transform. All
  caps is only for the oversized footer wordmark.**
  Why: "Dreamport" looks better in the header.
  <!-- 2026-12 (#300): "the header reads DREAMPORT in all-caps, but 'Dreamport' looks better there. All-caps in the footer is OK" -->

## Surfaces

- **Text inputs on a dark or photographic background have a solid white
  fill with dark text. Translucent (frosted) panels are haze and blur
  only, with no border.**
  Why: a see-through field had poor legibility and looked unfinished; the
  haze already sets the panel apart, so an outline adds nothing.
  <!-- 2026-12 (#300): "the email input in the header needs to have a solid white background"; "I don't like the border on the panel; just the background treatment is good, no border needed" -->

- **A 1px outline shows exactly 1 CSS pixel. Canvas and SVG strokes are
  centered on the shape's edge, so draw a 2px stroke behind the fill to
  show 1px outside it.**
  Why: the outline is meant to be very gentle, and a centered stroke
  doubles it.
  <!-- 2026-12 (#300): asked for "a very gentle 1px white border"; the first try "looks more like 2px than 1px" -->

## Imagery

- **Illustration is human-made or left out. Never use AI-generated
  illustration, including figures or scenes an agent draws in SVG or
  canvas. Where a scene is needed and no human-made art exists, show it as
  realistic UI (a chat thread, an app screen).**
  Why: human-made illustration is great; AI-generated illustration (as of
  December 2026) looks weird.
  <!-- 2026-12 (#300): of an agent-drawn cartoon, "I don't like the style"; "NOT like XKCD"; "Human-made illustrations are fine (great even), but AI-generated illustrations in Dec 2026 look weird" -->

## Motion

- **Keep ambient motion small, contained and non-rotational. Never run a
  full-viewport rotation, zoom or kaleidoscope loop as decoration.**
  Why: a large rotating field made Ian dizzy, an accessibility problem
  that `prefers-reduced-motion` doesn't cover, since most affected people
  never set it.
  <!-- 2026-12 (#300): the Kaleidoscope variant was "dizzying" -->

## Interaction

- **Never put information only behind hover. A click to reveal detail is
  fine, but what someone needs right away is visible without one.**
  Why: touch screens can't hover and keyboards reach it awkwardly, and
  hiding information in general is bad. Hover can repeat what's on screen
  or preview where a click goes; it can't be the only way to learn it.
  <!-- 2026-12 (#301): "I worry from an accessibility perspective about hiding valuable information from the user"; "Hiding information in general is bad, but I'd argue 'behind a click' isn't as bad as 'behind hover'" -->

- **Links go places; buttons do things.**
  Why: a control that looks like one and acts like the other surprises
  people, and assistive technology announces the two differently.
  <!-- 2026-12 (#301): "I'd definitely argue that links are for going places" -->

## In the app

- **On the home, Products lead and paths stay quiet. A path and milestone
  is one plain line ("Real Talk on Dream Sequence"), never a big number
  or the way Products are grouped. A Product with no path ("Collecting
  ideas") is a normal state, not an empty one.**
  Why: the Products are the stars of the show; paths do their heavy
  lifting in Pathfinder, and some Products are only collecting ideas,
  which is fine. A path can also have many milestones, and a big number
  gets hairy.
  <!-- 2026-12 (#301): "too much emphasis on milestone number"; "Some products may just be collecting ideas without being on a path, and that's OK!"; "The products are the stars of the show, not the paths" -->

- **The home is a summary of each Product, not a place to change it.
  Ticking a Task or finishing a milestone happens on the Product's own
  pages. Adding an idea is the one exception.**
  Why: the home is for seeing where things stand before diving in.
  <!-- 2026-12 (#301): "I don't like the idea that I'd check the box for completing a milestone directly from the home. It feels like this screen should be the summary of what I'm seeing, not where I'd actually update the product beyond adding an idea" -->

- **In-product screens earn their space with information. Landing-page
  scale (poster-size names, full-bleed bands of sky or white) is for the
  landing page. Big areas of sky or white are too bright: in the app, sky
  is an accent.**
  Why: a band per Product showed little useful information for the room
  it took, and the large bright areas were hard on the eyes.
  <!-- 2026-12 (#301): "very little useful info here compared to how much real estate this is taking"; "too bright (big sky blue, big white)"; "that blue on the buttons really brings the brightness" -->

- **Never give a User's thing a generated mark or a made-up position they
  didn't choose (a per-Product constellation, a spot on a map). Show their
  things in an order they can find them in.**
  Why: the User can't change a mark they don't like, and arbitrary
  placement is fun but hard to find things in.
  <!-- 2026-12 (#301): "What if I don't like the constellation?"; "the placement is arbitrary, visually fun but not easy to find from a practical standpoint" -->

## Copy

- **Example data in product mockups tells one realistic story a visitor
  understands at a glance. Numbers add up within a screen and across
  screens, and any business model is one simple rule (one price, one
  split).**
  Why: the math needs to work roughly, feel realistic, and be graspable in
  a cinch; content that doesn't make sense to a prospect undercuts the
  page.
  <!-- 2026-12 (#300): "the questions and answers shown don't make a ton of sense for a prospect"; "The math needs to work roughly, feel realistic, and get my head to wrap around it in a cinch" -->
