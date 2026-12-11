# Buyer review: fix list, ranked by effort

Source: a review of the public pages by a corporate/agency buyer who needs Scope 3 numbers they can defend to their own client (27 Nov 2026). Each finding was checked against the code before it went on this list.

**Effort:** **S** = copy or config only, under an hour each · **M** = small code change, under a day · **L** = product work, several days · **XL** = business, legal or partner work, not code.

**Verdict:** *Confirmed* = the code agrees with the reviewer · *Partly* = the reviewer is partly right · *Copy only* = the product works; the page describes it wrongly.

**Decision needed** means the owner must choose before anyone can fix it.

---

## S: copy and config (do these first)

These clear the reviewer's dealbreakers 1, 4, 6 and 7, plus most of the polish list. All are text changes.

| # | Fix | Where | Verdict |
|---|-----|-------|---------|
| S1 | Change the hero claim. Replace "Prove your events are sustainable" and "Every figure traces back to a published source" with wording that matches the product, e.g. "Measure your events' footprint with numbers your clients can check", and say that detailed measurement uses published factors while the quick estimate uses EcobServe defaults. | `src/pages/site/Home.tsx:63-64` | Confirmed. The quick estimate uses EcobServe assumptions (`Methodology.tsx:66`). |
| S2 | Remove the security claims that can't be backed up: "end-to-end encryption … at rest (AES-256)", "quarterly penetration testing", "regular third-party audits", "Third-party audited security controls". Use the FAQ's wording instead (TLS, bcrypt, 2FA, roles, audit log, no certifications yet). Add these phrases to `scripts/check-claims.sh` so they can't come back. | `src/pages/Certifications.tsx:32,174,201,219` | Confirmed. The claims check missed them. |
| S3 | Fix the Eventbrite contradiction. **The FAQ is the page that's wrong:** a direct Eventbrite import exists (`EventMeasurement.tsx:367`, `backend/src/services/eventbrite.service.ts`). Update the FAQ answer and say which plan includes the import (Planner and above). | `src/pages/FAQ.tsx:176` | Partly. The feature exists; the FAQ is out of date. |
| S4 | Fix the free-certificate contradiction. The Product table shows "—" for Explorer, but the FAQ says a free account can download one. Check which is true in the app, then make both pages say the same. | `src/pages/site/Product.tsx:111`, `src/pages/FAQ.tsx:22` | Confirmed contradiction. |
| S5 | Put a plan label on each deliverable on the home page. The reporting pack and exports are Impact Leader only (`export.routes.ts:12`). The bid pack and measurement are Planner and above (`measurement.routes.ts:13`). | `src/pages/site/Home.tsx:25-30` | Confirmed. |
| S6 | Change the "Industry benchmarking" wording to "Benchmarking against EcobServe events of the same type (after 10 measured events)". Drop "against competitors". | `src/pages/Pricing.tsx:136`, `AllFeaturesShowcase.tsx:86`, `Glossary.tsx:96`, migration plan features | Confirmed |
| S7 | Clean up the pricing tone: remove "(GPT)", "+5 more features" and "Carbon offset partners (coming soon)". Show only features that ship. | `src/pages/Pricing.tsx:113,116` | Confirmed |
| S8 | Say clearly that AI recommendations are suggestions, and that report figures come from the calculation engine, not the AI. | FAQ, Product, Pricing | Confirmed |
| S9 | Make the button label "Start free" everywhere. It still says "Start Free Demo" in some places. | `Navbar.tsx:530,846`, `About.tsx:154`, `AuthGate.tsx:132` | Confirmed |
| S10 | Remove the placeholder Blog item. It is an IRENA link dated "today" (`new Date()`). Hide the Blog link until there are real posts. | `src/pages/Blog.tsx:67-74` | Confirmed |
| S11 | Add support and billing facts to the FAQ: support hours, VAT, invoices, annual billing, EFT or purchase orders for Enterprise, but only for what is actually offered. | `src/pages/FAQ.tsx` | Confirmed gap. **Decision needed:** which payment methods do you accept? |
| S12 | Add a POPIA statement page or section: Information Officer name and contact, what the travel survey collects, the lawful basis, how long data is kept, where it is processed, and how to make a data request. This is a POPIA obligation, not a feature. | `src/pages/Privacy.tsx` | Confirmed gap. **Decision needed:** you must name the Information Officer. |

## M: small code changes

| # | Fix | Where | Verdict |
|---|-----|-------|---------|
| M1 | Make the Planner event limit match the pages. The pages say "6 events per year"; the code allows 6 **per month** (`subscription.ts:61`). Explorer allows 1 a month (12 a year), so as written the free plan looks more generous than Planner. | `backend/src/middleware/subscription.ts`, `Pricing.tsx:110`, `Home.tsx:51` | Confirmed. **Decision needed:** per month or per year, and what number? |
| M2 | Give each page its own title and description. Every page is currently "EcobServe — Sustainable Event Planner". | `index.html:13`, a small `usePageTitle` hook used by each page | Confirmed |
| M3 | Stop `BUILD_VERSION_PLACEHOLDER` appearing in dev and in non-Docker builds. Docker replaces it (`Dockerfile:21`), but `vite build` does not. Set it with a Vite plugin at build time, and skip the cache-busting reload completely in dev. | `index.html:38`, `vite.config.ts` | Partly. In a Docker production build the placeholder is replaced. |
| M4 | Check the reload loop and the blank first paint at 375px against a production build, not the Vite dev server. If it happens in production, fix the version-check script in `index.html`. | `index.html` inline script | Not yet reproduced |
| M5 | Remove or label the failing currency API call so the console stays clean. | Settings currency conversion | Not yet located |
| M6 | Change the API docs and Blog pages to the new site header and footer. | `src/pages/ApiDocs.tsx`, `src/pages/Blog.tsx` | Confirmed |
| M7 | Let users duplicate an event (copy its inputs into a new draft). This helps agencies with recurring clients. | events controller, route, button in EventsList | Confirmed missing |
| M8 | Show the quick estimate's limits on the result screen: one flight factor and no hotel nights, with a link to detailed measurement (which has short/long-haul by cabin class, high-altitude warming and hotel nights). | `src/components/ecobserve/CarbonCalculator.tsx` | Partly. Detailed measurement already covers flights properly. |
| M9 | Label the cookie banner's "device fingerprinting" as sign-in fraud detection that only runs with consent, or remove fingerprinting if it isn't needed. Fewer personal-data processors makes POPIA easier. | `ConsentBanner.tsx:33`, `consent.ts` | Confirmed. **Decision needed:** keep it? |

## L: product work

| # | Fix | Why it matters to this buyer |
|---|-----|------------------------------|
| L1 | Stop putting a score tier on certificates for quick estimates. Issue Silver/Gold/Platinum only for detailed measurements that meet a data-quality threshold. Quick estimates get a plainly labelled "Estimate summary". | Stops a client-branded Silver certificate from reading as greenwashing. |
| L2 | Base the score bands on published numbers, or drop the score. Either set the bands from a cited dataset (e.g. isla/PCMA per-attendee figures by event type), or replace the tier with "kg CO₂e per attendee compared with your own previous events". | The current bands are set by EcobServe and sit far below the cited isla figure of about 2 t per person. |
| L3 | Move the reporting pack (GHG Protocol/VSME/ISO 20121 Excel) down to Planner, or add a lighter per-event pack to Planner. | It is the main thing a buyer hands their client, and it currently needs the R1,999 plan. **Decision needed:** pricing. |
| L4 | Add an auditor access route: a read-only auditor role or share link that shows inputs, evidence files, factor versions and the calculation trail for one event. | This is the practical first step to "third-party verification" before any formal partnership. |
| L5 | Annual billing and invoice/EFT payment for Impact Leader and Enterprise. | Corporate procurement needs it. **Decision needed:** S11. |

## XL: business, legal and partners (not code)

| # | Fix | Notes |
|---|-----|-------|
| X1 | Complete POPIA compliance: register the Information Officer with the Information Regulator, sign operator agreements with hosting/email/payment providers, document the survey's lawful basis, and plan for a data breach. Then add GDPR coverage for EU attendees. | Legal advice needed. S12 is the public statement, X1 is the substance. |
| X2 | Name the team on About: founders, methodology lead, and any advisers, with LinkedIn links. | Removes the "can't verify the company" dealbreaker at low cost. |
| X3 | Get one real client or pilot case study with permission to name them, plus their before/after numbers. | Biggest single trust signal for this buyer. |
| X4 | A third-party verification route: a partner verifier or a methodology review by a named consultancy, published on the Methodology page. | Must come after L1, L2 and L4. |
| X5 | A security baseline you can evidence: one external penetration test with a summary letter, then a SOC 2 or ISO 27001 readiness plan. Publish only what you have. | Until then S2 keeps the site honest. |
| X6 | Carbon credit purchasing, once a registry partner is signed. | Keep "not available yet" wording until then. |

---

## Suggested order

1. **This week:** S1–S12 and M1, M2, M3, M6 (copy and small fixes). Answer the five decisions marked above.
2. **Next:** M4, M5, M7, M8, M9, then L1 and L2. These fix the certificate and score credibility.
3. **This quarter:** L3–L5, X1–X3.
4. **After that:** X4–X6.

## Not yet tested

The reviewer did not test the signed-in app. The logged-in flow (register → quick estimate → save → detailed measurement → survey → reporting pack → certificate → verify) still needs an end-to-end run, so the items above that depend on app behaviour (S4, M1, L1) are confirmed against the code only.


---

## Status (1 Dec 2026)

**Done (copy, config and small code):** S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, M2, M3, M6. S12 is published with the founder as Information Officer; the registration step is still open (X1). X2 is done with the founder only. L3 was decided as **keep the reporting pack at Impact Leader**, now stated on Home, Product, Pricing and the FAQ.

**Corrections to this list found while fixing it:**
- The attendee travel survey is anonymous: responses store no names, email addresses or IP addresses (`019_methodology_v2.sql`). The review that said it collects personal data was wrong; the Privacy page now says so.
- Certificates need Planner (`planner.routes.ts`), so the FAQ was wrong and the Product table was right.
- The client report PDF, client workspaces and share links are also Impact Leader (`export.routes.ts`, `client.routes.ts`).

**Still needs a decision or input:**
- M1: Planner is "6 events per year" on every page and in the plan data, but the code enforces 6 **per month**. Pages were left unchanged until the limit is chosen.
- S11: payment methods, VAT, invoicing and annual billing for the FAQ.
- M9: keep or remove device fingerprinting.
- X3: one real client or pilot case study (name, event, permission, numbers).
- X1: register the Information Officer with the Information Regulator; name the hosting and email providers on the Privacy page; sign operator agreements.

**Not done:** M4 and M5 (needs a production build against a running backend), M7, M8, L1, L2, L4, L5, X4 to X6.
