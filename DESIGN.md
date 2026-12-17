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

## Copy

- **Example data in product mockups tells one realistic story a visitor
  understands at a glance. Numbers add up within a screen and across
  screens, and any business model is one simple rule (one price, one
  split).**
  Why: the math needs to work roughly, feel realistic, and be graspable in
  a cinch; content that doesn't make sense to a prospect undercuts the
  page.
  <!-- 2026-12 (#300): "the questions and answers shown don't make a ton of sense for a prospect"; "The math needs to work roughly, feel realistic, and get my head to wrap around it in a cinch" -->
