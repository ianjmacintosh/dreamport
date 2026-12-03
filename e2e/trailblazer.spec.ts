import { expect, test, type Page } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { signIn } from "./sign-in";

/** Make a Path from Pathfinder, which opens its editor. */
async function addPath(page: Page, name: string) {
  await page.getByRole("link", { name: "Pathfinder", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Pathfinder" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Make New Path" }).click();
  const dialog = page.getByRole("dialog", { name: "Make New Path" });
  await dialog.getByLabel("Path name").fill(name);
  await dialog.getByLabel("Description").fill("Two days to sign-ups.");
  await dialog.getByRole("button", { name: "Make New Path" }).click();

  await expect(page).toHaveURL(/\/app\/paths\/[^/]+\/edit$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

/** Stage a Milestone from inside the open Manage Milestones Dialog. */
async function stageMilestone(page: Page, name: string) {
  await page
    .getByRole("dialog", { name: "Manage Milestones" })
    .getByRole("button", { name: "Add Milestone" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Add Milestone" });
  await dialog.getByLabel("Milestone name").fill(name);
  await dialog.getByLabel("Description").fill(`What ${name} is about.`);
  await dialog.getByLabel("Done when").fill(`${name} is done.`);
  await dialog.getByRole("button", { name: "Add Milestone" }).click();
  await expect(dialog).toBeHidden();
}

function isPathUpdate(url: string, method: string) {
  return /\/api\/paths\/[^/]+$/.test(url) && method === "PATCH";
}

function saveBar(page: Page) {
  return page.getByRole("region", { name: "Saving" });
}

/** Rename the Path on its Settings screen, then go back to Edit. */
async function renameInSettings(page: Page, name: string) {
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
  const written = page.waitForResponse(
    (res) =>
      isPathUpdate(res.url(), res.request().method()) && res.status() === 200,
  );
  await page.getByLabel("Path name").fill(name);
  await page.getByLabel("Description").focus();
  await written;
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Edit" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("make a Path, manage its Milestones, rename it in Settings, edit a Milestone, give it a Task, and save a version", async ({
  page,
}) => {
  // The e2e database outlives a run, so this run's Path gets its own name.
  const pathName = `Weekend Launch ${Date.now()}`;
  await signIn(page, TEST_EMAILS.e2eTrailblazer);
  await addPath(page, pathName);
  await expect(page.getByText("No Milestones yet.")).toBeVisible();
  const save = saveBar(page).getByRole("button", { name: "Save", exact: true });
  const barStatus = saveBar(page).getByRole("status");
  await expect(barStatus).toHaveText("Nothing is saved yet.");
  await save.click();
  await expect(saveBar(page).getByRole("alert")).toHaveText(
    "Add a Milestone before saving a version.",
  );
  await expect(barStatus).toHaveText("Nothing is saved yet.");

  // Adds and moves wait for Update Milestones, so Cancel sends nothing.
  const sent: string[] = [];
  page.on("request", (req) => {
    if (isPathUpdate(req.url(), req.method())) sent.push(req.url());
  });
  await page.getByRole("button", { name: "Manage Milestones" }).click();
  const editPath = page.getByRole("dialog", { name: "Manage Milestones" });
  await stageMilestone(page, "Discarded");
  await editPath.getByRole("button", { name: "Cancel" }).click();
  await expect(editPath).toBeHidden();
  await expect(page.getByText("No Milestones yet.")).toBeVisible();
  expect(sent).toEqual([]);

  await page.getByRole("button", { name: "Manage Milestones" }).click();
  await stageMilestone(page, "First");
  await stageMilestone(page, "Second");
  const staged = editPath
    .getByRole("list", { name: "Milestones" })
    .getByRole("listitem");
  await expect(staged).toHaveText(["1. First", "2. Second"]);
  // Several presses in a row: the handle keeps focus through each move.
  const handle = editPath.getByRole("button", { name: "Move Second" });
  await handle.focus();
  for (const [key, order] of [
    ["ArrowUp", ["1. Second", "2. First"]],
    ["ArrowDown", ["1. First", "2. Second"]],
    ["ArrowUp", ["1. Second", "2. First"]],
  ] as const) {
    await page.keyboard.press(key);
    await expect(staged).toHaveText(order);
    await expect(handle).toBeFocused();
  }
  const updated = page.waitForResponse((res) =>
    isPathUpdate(res.url(), res.request().method()),
  );
  await editPath.getByRole("button", { name: "Update Milestones" }).click();
  expect((await updated).status()).toBe(200);
  await expect(editPath).toBeHidden();
  expect(sent).toHaveLength(1);

  await renameInSettings(page, `${pathName}, renamed`);
  const route = page.getByRole("list", { name: "Milestones" });
  const stops = route.getByRole("listitem");
  await expect(stops).toHaveText([/^1Second\s*No Tasks$/, /^2First/]);
  // The first Milestone is picked to start.
  await expect(
    page.getByRole("heading", { level: 3, name: "Second" }),
  ).toBeVisible();
  await expect(route.getByRole("button", { name: "Second" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await route.getByRole("button", { name: "First" }).click();
  await expect(route.getByRole("button", { name: "First" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("heading", { level: 3, name: "First" }),
  ).toBeVisible();
  await expect(page.getByText("What First is about.")).toBeVisible();

  await page.getByRole("button", { name: "Edit Milestone" }).click();
  const editMilestone = page.getByRole("dialog", { name: "Edit Milestone" });
  await expect(editMilestone.getByLabel("Milestone name")).toHaveValue("First");
  await editMilestone.getByLabel("Milestone name").fill("First, edited");
  await editMilestone.getByLabel("Outcome").fill("A problem worth a weekend");
  await editMilestone.getByRole("button", { name: "Update Milestone" }).click();
  await expect(editMilestone).toBeHidden();
  await expect(
    page.getByRole("heading", { level: 3, name: "First, edited" }),
  ).toBeVisible();
  await expect(page.getByText("A problem worth a weekend")).toBeVisible();

  await page.getByLabel("Task title").fill("Talk to 5 potential customers");
  await page.getByRole("button", { name: "Add Task" }).click();
  const tasks = page.getByRole("list", { name: "Tasks" }).getByRole("listitem");
  await expect(tasks).toHaveText([/^Talk to 5 potential customers/]);
  await expect(page.getByLabel("Task title")).toHaveValue("");
  await expect(stops).toHaveText([/^1Second/, /^2First, edited\s*1 Task$/]);

  // The URL names the picked Milestone, so a reload opens it again.
  await page.reload();
  await expect(stops).toHaveText([
    /^1Second\s*No Tasks$/,
    /^2First, edited\s*1 Task$/,
  ]);
  await expect(
    route.getByRole("button", { name: "First, edited" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(tasks).toHaveText([/^Talk to 5 potential customers/]);

  // Deleting the picked Milestone picks the first one left.
  await route.getByRole("button", { name: "Second" }).click();
  await page.getByRole("button", { name: "Edit Milestone" }).click();
  await editMilestone.getByRole("button", { name: "Delete" }).click();
  await editMilestone.getByRole("button", { name: "Delete" }).click();
  await expect(editMilestone).toBeHidden();
  await expect(stops).toHaveText([/^1First, edited/]);
  await expect(
    page.getByRole("heading", { level: 3, name: "First, edited" }),
  ).toBeVisible();

  await expect(barStatus).toHaveText("Nothing is saved yet.");
  await save.click();
  await expect(barStatus).toHaveText("Version 1 is saved.");
  await page.reload();
  await expect(barStatus).toHaveText("Version 1 is saved.");
});

test("Update Milestones past 150 Milestones and Tasks shows the cap and changes nothing", async ({
  page,
  baseURL,
}) => {
  const pathName = `Full Path ${Date.now()}`;
  await signIn(page, TEST_EMAILS.e2eTrailblazer);
  await addPath(page, pathName);

  // Fill the Draft to the cap in one request, as Update Milestones would.
  const pathUrl = new URL(page.url()).pathname
    .replace("/app/", "/api/")
    .replace(/\/edit$/, "");
  const filled = await page.request.patch(pathUrl, {
    headers: { origin: new URL(baseURL ?? "").origin },
    data: {
      name: pathName,
      milestones: Array.from({ length: 150 }, (_, i) => ({
        name: `Step ${i + 1}`,
        description: "A step.",
        doneWhen: "It's done.",
      })),
    },
  });
  expect(filled.status()).toBe(200);
  await page.reload();

  await page.getByRole("button", { name: "Manage Milestones" }).click();
  const editPath = page.getByRole("dialog", { name: "Manage Milestones" });
  await stageMilestone(page, "One too many");
  await editPath.getByRole("button", { name: "Update Milestones" }).click();
  await expect(editPath.getByRole("alert")).toHaveText(
    "A Path can have up to 150 Milestones and Tasks combined. Remove one to make room.",
  );
  await editPath.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(
    page.getByRole("list", { name: "Milestones" }).getByRole("listitem"),
  ).toHaveCount(150);
});

test("Discard Changes puts the Draft back as its latest version saved it", async ({
  page,
}) => {
  const pathName = `Discard Draft ${Date.now()}`;
  await signIn(page, TEST_EMAILS.e2eTrailblazer);
  await addPath(page, pathName);
  const bar = saveBar(page);
  const openDiscard = bar.getByRole("button", { name: "Discard Changes" });
  const editPath = page.getByRole("dialog", { name: "Manage Milestones" });
  await page.getByRole("button", { name: "Manage Milestones" }).click();
  await stageMilestone(page, "First");
  await editPath.getByRole("button", { name: "Update Milestones" }).click();
  await expect(editPath).toBeHidden();
  await expect(openDiscard).toHaveCount(0);

  const taskTitle = page.getByLabel("Task title");
  const addTask = page.getByRole("button", { name: "Add Task" });
  await taskTitle.fill("Kept Task");
  await addTask.click();
  await expect(taskTitle).toHaveValue("");
  await bar.getByRole("button", { name: "Save", exact: true }).click();
  await expect(bar.getByRole("status")).toHaveText("Version 1 is saved.");
  await expect(openDiscard).toHaveCount(0);

  await renameInSettings(page, `${pathName}, renamed`);
  await expect(bar.getByRole("status")).toHaveText(
    "You have unsaved changes since Version 1.",
  );
  await page.getByRole("button", { name: "Manage Milestones" }).click();
  await stageMilestone(page, "Second");
  await editPath.getByRole("button", { name: "Update Milestones" }).click();
  await expect(editPath).toBeHidden();
  await taskTitle.fill("Discarded Task");
  await addTask.click();

  const heading = page.getByRole("heading", { level: 1 });
  const stops = page
    .getByRole("list", { name: "Milestones" })
    .getByRole("listitem");
  const tasks = page.getByRole("list", { name: "Tasks" }).getByRole("listitem");
  const edited = async () => {
    await expect(heading).toHaveText(`${pathName}, renamed`);
    await expect(stops).toHaveText([/^1First/, /^2Second/]);
    await expect(tasks).toHaveText([/^Kept Task/, /^Discarded Task/]);
  };
  const restored = async () => {
    await expect(heading).toHaveText(pathName);
    await expect(stops).toHaveText([/^1First\s*1 Task$/]);
    await expect(tasks).toHaveText([/^Kept Task/]);
  };
  await edited();

  const sent: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/discard-changes")) sent.push(req.url());
  });
  // Discard Changes asks in the bar itself, never in a Dialog.
  const asking = "Discard your changes since Version 1? This can't be undone.";
  await openDiscard.click();
  await expect(bar.getByRole("status")).toHaveText(asking);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await bar.getByRole("button", { name: "Cancel" }).click();
  await expect(bar.getByRole("status")).toHaveText(
    "You have unsaved changes since Version 1.",
  );
  await edited();
  expect(sent).toEqual([]);

  await openDiscard.click();
  await expect(bar.getByRole("status")).toHaveText(asking);
  await openDiscard.click();
  await restored();
  await expect(bar.getByRole("status")).toHaveText("Version 1 is saved.");
  expect(sent).toHaveLength(1);

  await page.reload();
  await restored();
});
