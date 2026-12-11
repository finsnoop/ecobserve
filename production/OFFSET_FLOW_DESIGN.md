# Offset Purchase Flow – Design (P0-07)

**Status:** built (P3-01, Nov 2026) and tested against a real database with Paystack stubbed. Purchasing stays **off** until a supplier is contracted and `OFFSET_PURCHASES_ENABLED=true` is set; until then the route returns 503.

What is built: reservation with a footprint cap and a 24-hour expiry, Paystack payment with an `OFS-` reference, webhook confirmation with an amount and currency check (idempotent), release of stock on failure or expiry (hourly job), admin-only registry retirement (`POST /api/admin/offset-purchases/:id/retire`), admin-only project listing that requires a registry ID and link (`POST /api/admin/offset-projects`), and retired credits with serials on the PDF report. What is left: choosing the supplier (below) and the sign-off.

## Why the old flow was unsafe

The old `purchaseOffset` had four problems:

- It recorded purchases as `completed` without taking any payment.
- It accepted negative quantities, which added credits back into stock.
- It read the stock and then wrote it in two separate steps, so two buyers could oversell the same credits.
- It never retired anything on a registry.

A customer could therefore claim offsets that had never been bought or retired.

## What is already in place (migration 018 and code)

- `purchaseOffset` checks that `tonsPurchased` is a positive number with at most 3 decimals.
- It reserves stock with one conditional `UPDATE … WHERE available_tons >= $1` inside a transaction, so overselling is impossible.
- It records purchases as `pending`, never `completed`.
- New columns:
  - `carbon_offsets`: `registry`, `registry_project_id`, `registry_url`
  - `offset_purchases`: `payment_reference`, `paid_at`, `retired_at`, `registry_retirement_serial`, `registry_retirement_url`
- Projects without a `registry_project_id` are deactivated. The illustrative seed projects are no longer inserted.

## Target flow

```
Organiser chooses project + tonnes
  → POST /api/planner/carbon-offsets/purchase
      validate: 0 < tonnes ≤ event's measured footprint (latest Measure-mode result)
      transaction: reserve stock (conditional UPDATE), insert offset_purchases status='pending'
      create Paystack transaction (metadata: { type: 'offset', purchaseId })
  → redirect to Paystack
Paystack webhook charge.success (signature verified, amount + currency checked)
  → offset_purchases status='paid', paid_at, payment_reference
  → queue retirement request to the supplier
Supplier confirms retirement (API or admin entry)
  → status='retired', retired_at, registry_retirement_serial, registry_retirement_url
Payment fails or is abandoned for 24 hours
  → status='failed'; release the reserved stock in the same transaction
Refund
  → only before retirement; status='refunded'; release stock
```

States: `pending → paid → retired`, or `pending → failed`, or `paid → refunded`.

## Rules

1. **No claim before retirement.** Certificates and reports may mention credits only when the purchase is `retired`, and must show the registry serial with a link.
2. **Claim wording:** "Climate contribution: X t CO₂e of verified credits retired (registry, serial)". Never "carbon neutral" or "offset".
3. **Cap:** total retired tonnes per event cannot exceed the event's latest measured footprint.
4. **Price:** read from the database at purchase time. Never accept a price from the client.
5. **Reconciliation:** a daily job lists `paid` purchases older than 7 days that are not yet retired, and alerts the operations owner.

## Supplier shortlist (to confirm commercially)

Look for suppliers that sell retired credits through an API and give registry serials. Prefer African projects:

- Credits on **Verra** (VCS) and **Gold Standard** registries, for example cookstove, reforestation and renewable energy projects in South Africa, Kenya, Rwanda and Uganda.
- Retail API providers that retire on the customer's behalf and return serials (evaluate several).
- SA carbon-tax offset projects listed on the **SA Carbon Offset Administration System (COAS)**. These are relevant to SA corporate clients who are carbon-tax payers.

For each supplier, check:

- Retirement in the buyer's name
- Serial numbers in the API response
- Pricing in ZAR
- Minimum order size
- Refund terms
- Project documents for due diligence

## Sign-off

- [ ] Product owner ____
- [ ] Finance (Paystack flows, refunds) ____
- [ ] Legal (claims wording) ____
