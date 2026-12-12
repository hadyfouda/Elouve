# Elouve store database (Supabase)

Project: `awnvpamrvyzfbwjlwnro` (eu-west-1). The site talks to it with the public
publishable key in `index.html`; that key can only do what is listed below.

## Tables (edit these in the Supabase dashboard → Table Editor)

| Table | What it is | Who can read it from the site |
|---|---|---|
| `products` | Price, sale price (`compare_at_price`), sold-out sizes, pre-order flag. **Orders are always charged these prices**, and the site updates its own display from them. | everyone (active rows) |
| `shipping_zones` | Delivery fee and days per zone, and which governorates belong to it. | everyone |
| `store_settings` | `free_shipping_over` (0 = off). | everyone |
| `coupons` | Discount codes: `percent`, `fixed` or `free_shipping`, optional `min_order`, `valid_until`, `max_uses`. | nobody |
| `orders`, `order_items` | Every order. Change `status` (received → preparing → shipped → delivered, or cancelled / returned) and `payment_status` (awaiting → confirmed) here; customers see it on the tracking page. | nobody |
| `preorder_requests` | "Notify me" and pre-order sign-ups. Tick `notified` after messaging them. | nobody |

## Functions the site calls

- `quote_order(p_items, p_governorate, p_coupon)`: live totals for checkout.
- `place_order(p)`: prices the order on the server and saves it; returns the order number.
- `track_order(p_order_no, p_phone)`: needs the order number and the same mobile.
- `request_preorder(p)`: adds a pre-order / notify-me request.

Each one checks its input (prices, sold-out sizes, governorate, codes, phone, a limit
of 5 orders per phone per 10 minutes). The pricing logic lives in the `private` schema,
which the site cannot reach.

## Management app (`/admin/`)

https://elouve.shop/admin/ (installable on Android and iPhone from the browser menu). It replaces the
old Android app: everything now lives here.

| Role | Sees |
|---|---|
| `owner` | Everything: home dashboard, orders, models and stock, making (workshop runs, materials, suppliers), money (vaults, expenses, staff pay, monthly profit), and under "More": pre-order sign-ups, delivery fees, discount codes, team, which vault order money goes to. |
| `staff` | Orders only: see them, move their status, notes, and add orders taken on WhatsApp / Instagram / phone (`staff_create_order`). |

The database enforces these rules (`staff` table, RLS policies, column grants and the
`owner_*` / `staff_*` / `admin_*` functions), not only the screens. The owner screens live in
`admin/ops.js`.

Adding people: an owner adds an email on the Team page. If that email already has an
account it joins at once; otherwise it joins as soon as that account is created
(`staff_invites` + trigger `on_auth_user_created_claim_invite`).

## Stock

- `products.track_stock`: when on, the site sells only what is in stock. Off (the default for the
  original website products) means unlimited, with sold-out sizes set by hand.
- `product_variants`: pieces on hand per colour/size. Orders that are new or being prepared hold
  pieces; shipping takes them out of `on_hand`; a return (or moving an order back) puts them back.
  This happens in triggers on `orders`, whichever app changes the status.
- `products.out_of_stock` (`{"colour": ["size", ...]}`) and `sold_out_sizes` are recomputed
  automatically; the site reads them to lock sizes per colour, and `place_order` refuses anything
  out of stock (rows are locked so two people can't buy the last piece).
- `product_costs.unit_cost`: cost of one piece (owner only). Workshop runs update it as a weighted
  average; the cost is copied to `order_item_costs` when an order ships, for the profit report.

## Making

`suppliers` (fabric, workshop, accessories), `materials` (stock and average cost), `purchases`
(+ `purchase_items`), `workshop_runs` (+ `run_materials`, `run_pieces`) and `supplier_moves`
(what you owe: + bills, − payments). A run uses materials from stock, adds the finished pieces to
stock and works out the cost per piece.

## Money

`vaults` and `money_moves` (+ into a vault, − out). Order money is automatic: a cash-on-delivery
order adds its total when delivered, a transfer when its payment is confirmed; returns and refunds
add a correcting entry (`private.sync_order_money`). `owner_settings` says which vault each payment
method lands in. `employees` + `employee_moves` track salaries, bonuses and advances.
`owner_month_report(month)`: delivered sales − cost of pieces sold − expenses − salaries.

## Deleting

Every delete button in the management app goes through `owner_delete(kind, id, extra, confirm)`.
Called with `confirm = false` it returns what would happen (`delete`, `archive` = stop and hide but
keep history, or `blocked` with the reason) and the effects in Arabic; the app shows that before
anything happens. Things with history are stopped rather than deleted so reports stay right; undoing
a workshop run or a material purchase reverses stock, supplier balances and money, and is refused
once its pieces were sold or its materials used. Only cancelled orders can be deleted.
Kinds: product, product_restore, color, size, run, purchase, supplier_payment, supplier, material,
vault, employee, employee_move, order, preorder, staff.

## Catalogue (products and photos)

The website reads its catalogue from the database (`products` where `active`, and `colors`) and keeps
the last copy on the visitor's device so repeat visits show at once. Owners manage everything from
the admin (Stock → a model): English/Arabic name, description and fabric, category, collection
(Summer / Winter), "new", "best seller", pre-order arrival date, display order, colours, sizes,
prices and photos.

- `colors`: the colour list (key, English and Arabic names, swatch hex); managed under More → Colours.
- `products.images`: `{"<colour>": [{"src", "thumb"}, ...]}`, first photo = main. Paths starting with
  `img/` are files in this repository (the sample products); others are in the public Storage bucket
  `products` (`p/<product>/<colour>-<id>-1600.webp` and `-700.webp`). The admin resizes photos in the
  browser before uploading. Only owners can upload or delete (storage policies); anyone can view.
- A product shows on the site only when it is active, has at least one colour and a photo.
- New products get a readable id from their English name (used in the link, e.g. `#the-linen-dress`).

## New-order notifications (Web Push)
- Each team member opens the admin on their phone/computer → Orders → **تفعيل**. On iPhone the admin must first be added to the home screen (Safari → Share → Add to Home Screen) and opened from that icon.
- When a row is inserted into `orders`, the trigger `orders_notify` calls the Edge Function `notify-order` (via pg_net) with a shared secret kept in Vault (`push_notify_secret`). The function sends a push to every device in `push_subscriptions` that belongs to an active team member.
- VAPID keys are generated once by the function itself and kept in Vault; they never leave the server. Dead devices (404/410) are removed automatically.
- The admin's `sw.js` shows the notification and opens the orders list when tapped.

## Payment details (InstaPay, Vodafone Cash)
- Written by the owner in the admin: More → بيانات الدفع. Stored in `store_settings` (`instapay_address`, `instapay_link`, `vodafone_number`); the database checks the formats (link must be https, wallet number 01xxxxxxxxx).
- The site reads them at checkout. A method whose details are empty is hidden from customers, and `place_order` refuses it (`pay_unavailable`), so nobody can pay to a missing number. Staff-entered orders are not affected.

## Admin speed
- Orders in the app: every open order, every transfer waiting for confirmation, and the last 60 days. After the first load only orders that changed are downloaded (`updated_at`), with a full reload every 15 minutes. The search box also searches older orders on the server.
- Live updates: `orders` is in the `supabase_realtime` publication (inserts and updates only); row-level security means only the team receives them. A minute-by-minute check runs only if the live connection drops.
- Product photos are always saved as WebP. Safari can't make WebP itself, so `admin/vendor/` holds the jSquash WebP encoder (Apache-2.0, loaded only when Safari adds a photo); JPEG is the fallback.

## Site texts (نصوص الموقع)
- Owner edits them in the admin: More → نصوص الموقع. Stored in `site_content` (one row per block: announce, offers (moving strip under the top bar, one offer per line, on/off, speed), hero, story, about, exchange, shipping, privacy, contact, sizes, footer). Everyone can read; only `owner_save_content` writes, and it checks every block (allowed fields, lengths, WhatsApp number, e-mail, Instagram/TikTok/Facebook links, size-chart numbers).
- Long texts use a simple format: blank line = paragraph, `## ` = heading, `- ` = list item. Everything is escaped on the site, so no HTML can be injected. Text in [square brackets] marks a page as a template on the site.
- The site loads the texts together with the catalogue and keeps them on the device like the catalogue. `CONTENT_DEFAULTS` in index.html is only used if the database can't be reached on a first visit.
- A WhatsApp number shows a WhatsApp button on every page (not at checkout) and on the Contact page; social links appear in the footer.

## WhatsApp list ("First to know")
- The footer form asks for a WhatsApp number (was a non-working email form). `subscribe_whatsapp` (open to visitors) adds an Egyptian mobile number to `wa_subscribers`, and answers the same whether or not the number was already there.
- Only the owner can see the list: admin → More → مشتركين واتساب (copy all numbers, download a CSV, open a chat, remove a number with `owner_remove_subscriber`).

## Suggested selling price
- Settings in admin → More → إعدادات التسعير, stored in `owner_settings.pricing` (owner only, saved with `owner_save_pricing`): packaging and ads per piece (EGP), returns and margin as % of the selling price, rounding step.
- Suggested price = (cost per piece + packaging + ads) ÷ (1 − margin − returns), rounded up. Shown on every run, while recording a run, and in the product editor with the current price's profit, margin and the largest discount that still doesn't lose money. It never changes a price by itself.
