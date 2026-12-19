# Products

A signed-in User's `/app` is the home (#301): a Midnight focus band
showing one Product over the "All products" table. Products are added on
their own page (`/app/products/new`) and deleted from the Product's page.
A User never sees another User's Products.

## Sub-features

- `products-add` is `link "Add New Product"` on the home, which opens
  `/app/products/new` with a `Product name` field; adding opens the new
  Product's page.
- `products-open` opens `/app/products/<id>`, with the Product name as the
  heading; from the home it's the band's `link "Go to <name>"`.
- `products-describe` uses "Edit Description" to set a description and
  Save it. Saving an empty field clears it ("No description yet.").
- `products-delete` is `button "Delete Product"` on the Product's page,
  which turns into a confirming `Delete Product` beside `Cancel`, then
  returns to `/app`.
- `home-band` starts on the table's first row (name A to Z) and follows a
  clicked row (`button "<name>"` in the table). It holds the idea count and
  `textbox "New idea for <name>"` + `button "Add Idea"`, and one card per
  in-progress path: milestone segments (`link "<milestone> (done|current|ahead)"`),
  the caption's milestone link and the Next Task link, all to the Journey page.
- `home-table` sorts by `button "Product"`, `"Summary"` or `"Paths"`
  (a second click flips; `th[aria-sort]` says which), or below 640px by
  `combobox "Sort by"`. `searchbox "Find a product"` filters by name or
  summary; no match offers `link "Add “<query>” as a new product"`, which
  opens the add page with the name filled in.

## How to get to it (user POV)

- Sign in, which lands on `/app` (the home).
- The `Products` link in AppNav from any `/app/...` page.
- The `Products` breadcrumb on inner pages.

## Driving it with chrome-devtools-axi

Preconditions: signed in on `/app`.

- **Add.** `$S/act.sh click link 'Add New Product'`, then
  `$S/act.sh fill textbox 'Product name' "Verify scale app"`, then
  `$S/act.sh click button 'Add Product'`, then
  `$S/wait.sh 'heading "Verify scale app"'`. Result: the Product's page.
- **Persist.** `eval "location.reload()"`, then `$S/wait.sh "Verify scale app"`.
- **Find on the home.** `chrome-devtools-axi open "$BASE_URL/app"`; the
  table has `button "Verify scale app"`. Click it, and the band's heading
  is the name.
- **Describe.** On the Product's page, `$S/act.sh click button 'Edit Description'`, then
  `$S/act.sh fill textbox 'Description' "Weighs flour"`, then
  `$S/act.sh click button 'Save'`. The text shows and the textbox is
  gone.
- **Delete.** On the Product's page: `$S/act.sh click button 'Delete Product'`,
  then `$S/wait.sh 'button "Cancel"'`, then click `Delete Product` again.
  The page goes to `/app` and the Product is gone.
- **Proof.** `$S/db.sh 'SELECT name, description FROM products'`.
  `scripts/smoke.sh` runs Add, Persist and Delete end to end with this proof.

## Gotchas

- Delete holds "Deleting…" for a minimum duration (#89), so wait for
  `/app` instead of asserting right away.
- The phone `Sort by` select is a native `<select>`: set it with
  `eval` (`el.value = "path:desc"` then a bubbling `change` event).
- Products columns are camelCase: `"userId"`, `"createdAt"`.
