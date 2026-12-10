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

https://hadyfouda.github.io/Elouve/admin/ (installable on Android and iPhone from the browser menu).

| Role | Can do |
|---|---|
| `owner` | Everything: orders, transfer confirmation, sales figures, prices and sold-out sizes, delivery fees, discount codes, team. |
| `staff` | Orders (see, move status, notes) and the pre-order list. No sales totals, prices, codes, transfer confirmation or team. |

These rules are enforced by the database (`staff` table, RLS policies, column grants and the
`admin_*` functions), not only by the screens.

Adding people: an owner adds an email on the Team page. If that email already has an
account it joins at once; otherwise it joins as soon as that account is created
(`staff_invites` + trigger `on_auth_user_created_claim_invite`).
