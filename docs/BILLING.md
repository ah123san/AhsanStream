# Monthly and yearly membership operations — release 38

The published website continues in free mode. On 5 October 2026 the owner asked
for **$1 USD monthly and $10 USD yearly**. These exact starting drafts are shown
in Membership and Owner billing, without a database seed or a live charge.
Save both drafts before a checkout test. No merchant account, real gateway keys
or live approval has been configured. This release implements the billing code
and local verification; it does not establish a connected
merchant, bank settlement or real sandbox acceptance. Safepay is the implemented
adapter candidate, subject to the owner's actual merchant eligibility.

## What is implemented

- Release 40 checks current viewer permission after input, at the guarded new
  invoice reservation and immediately before customer provider preparation,
  resumption or reconciliation. Suspension during a pending form cannot start
  those requests; an existing invoice/retry ID stays intact. Once an authorized
  provider request is issued, it cannot be recalled. Verified payment/refund
  facts remain recordable after later suspension; they never bypass suspended
  viewing or mean that suspension automatically cancels/refunds a payment.
- Owner-only monthly/yearly pricing in **Membership & payments**. Both prices
  use one reviewed USD or PKR currency and exact integer minor units. Starting
  USD quotes are 100 cents for one month and 1,000 cents for one year. The
  yearly card accurately compares its price with twelve monthly purchases.
  Every purchase uses manual renewal; there is no automatic recurring debit.
- Legacy annual PKR settings remain readable without changing their price or
  inventing a monthly quote. Saving both new fields deliberately upgrades the
  draft format; existing invoices retain their original values. An old
  annual-only form cannot erase a saved monthly price. Saved prices and Owner
  permission are checked again inside the guarded price-save transaction.
- Owner-only sandbox checkout and status review, separate from customer live
  orders. A sandbox payment cannot provide live viewing access.
- Owner **Review all payment orders** with account/email/order/reference search,
  live/sandbox and saved-status/review filters, 25 orders per page and complete
  confirmation-event pages. Only the Owner can read these financial controls;
  other staff roles retain their existing catalog/support permissions.
- A customer membership page, explicit plan/price/duration/renewal consent, own checkout
  review, server status confirmation, private paginated payment history and JSON
  record downloads. English and Roman Urdu are supported. Native forms also work
  without JavaScript; an uncertain response should resume the saved order.
- Explicit **Retry this checkout** for an interrupted, unbound pending customer
  order. The customer reviews its saved price, duration and manual terms again.
  Preparation requires the current approved offer to match the original price;
  it never creates another invoice, changes ownership or grants access.
- An interrupted unbound Owner sandbox order has the same explicit retry flow,
  with price/consent checks, without a second invoice or an unusable status
  button. Each plan can be tested separately.
- Provider-hosted payment entry. Raw card details are never collected or saved
  by Ahsan Stream. Short-lived checkout authentication belongs only in the
  authenticated account's top-level checkout link, with no referring URL.
- Exact signed-event verification and server reconciliation against the saved
  merchant, environment, tracker, order, amount and currency. A return link or
  query parameter cannot confirm payment.
- One-calendar-month or one-calendar-year periods in UTC, expiry, successive
  manual renewals (including switching between the two durations), failed,
  cancelled and expired checkout, full refunds and confirmed reversals. A
  refunded period creates a real gap; a separately paid future renewal does not
  silently cover it. January 31 monthly expiry clamps to the last valid day of
  February; February 29 annual anniversaries clamp to February 28. There is
  no prorated mid-period upgrade: a newly purchased period appends after the
  existing paid tail. Every saved order stores its own duration before payment.
- Server checks before watch preparation and uploaded video/subtitle delivery,
  including HEAD, ranges and conditional responses. Paid responses are private,
  no-store. Staff preview and owner media-backup permissions are retained.

There is no automatic recurring debit, self-service card management, tax invoice
service, bank-settlement dashboard or owner button to mark an order paid. The
download is a saved payment record, not a tax invoice. For a refund, use Support
and the provider's merchant tools; this release consumes confirmed refund events
but does not issue a refund from the website.

## Configuration and release sequence

Use protected native hosting settings. Never put merchant keys in source,
screenshots, chat messages, account forms, exports or handover documents.
`.env.example` contains names and empty values only; publishing it does not
configure hosting. Runtime configuration is separate from database backups.

| Setting | Meaning |
| --- | --- |
| `STREAM_VIEWING_MODE` | Absent or `free` keeps existing free viewing; `paid` requires approved live configuration |
| `STREAM_PAID_RELEASE_APPROVED` | Separate trusted release approval; only exact `yes` permits live configuration |
| `SAFEPAY_ENVIRONMENT` | `sandbox` or `live`; the live API uses the provider's production environment |
| `SAFEPAY_PUBLIC_KEY` | Merchant identifier from the correct provider environment |
| `SAFEPAY_SECRET_KEY` | Protected merchant API credential |
| `SAFEPAY_WEBHOOK_SECRET` | Protected current HMAC verification key |
| `SAFEPAY_WEBHOOK_SECRET_PREVIOUS` | Optional previous key during the provider's rotation grace period |
| `STREAM_BILLING_ORIGIN` | Exact HTTPS canonical origin, without path, credentials, query or fragment |
| `STREAM_ACTIVE_PLAN_HASH` | Exact SHA-256 token of both reviewed saved prices, currency and manual terms; required for new customer checkout |

1. Confirm merchant eligibility and actual gateway acceptance/fees for the
   requested $1/$10 USD quotes, manual renewal, support/refund operations and
   intended launch domain/audience. USD is sent in cents without an application
   exchange-rate conversion. Legacy PKR orders remain PKR. If currency changes
   are needed, review and save them explicitly; no bank settlement amount or
   profit is inferred from the advertised prices.
2. Save both drafts. This does not activate paid viewing. The owner screen
   exposes the reviewed token in **Checkout approval**; it is a price-version
   identifier, not a merchant secret. The shared token approves both prices;
   changing either price or their currency requires a new approval.
3. Configure the sandbox keys and canonical return origin. Keep viewing free and
   live approval disabled. Start an owner test and complete real provider
   sandbox success for each duration, failures, abandonment, retries, expiry,
   mixed renewals, refunds and reversal
   journeys. Download and keep the dated results.
4. Verify external signed-event delivery to `/api/billing/safepay` on the
   intended hosting. The current Site is owner-private: native dispatch may
   block an unauthenticated gateway before this handler runs. Do not share a
   platform bypass token or change the audience to evade this boundary. Confirm
   a supported hosting/event-delivery arrangement before release.
5. Verify supported hosted sign-in, intended viewer access, real devices,
   protected uploaded media, first-launch delivery/cost target and isolated
   recovery. Record the four acceptance milestones in `RELEASE-SCOPE.md`.
6. Only after acceptance, configure the real live account, approval, exact price
   token and paid viewing through trusted hosting settings. Changing a draft
   pauses new purchases until its new token is approved. Existing invoices and
   paid periods keep their saved values. Do not switch merchant accounts or
   environments while old pending invoices still need reconciliation.

## Orders, events and abuse bounds

`billing_orders` stores the trusted Site-scoped account, request ID, provider and
environment, immutable quote/reference, `period_months` (1 or 12), status and
recorded period. The appended migration defaults older orders to 12 without
rewriting their amount, currency or period dates. Unique
account/request and provider/environment/reference constraints prevent duplicate
bindings. Existing requests are resumable and cannot switch their purchased
duration. New live Safepay requests are limited
atomically to ten per account per rolling hour and thirty per rolling day; saved
retries consume no new slot. This is not a global gateway rate limiter.

`billing_events` stores semantic fingerprints and unique provider/environment
event IDs. Event, order and audit writes share one guarded transaction. Grant
retries and overlapping renewals converge; altered semantic replay fails.
These tables deliberately have no profile-deletion cascade. Provider-bound
orders do not change price or duration when either draft changes. Provider
confirmation uses the saved duration; browser fields or notification metadata
cannot grant a different plan. A provided metadata duration must match the
server order.

Provider calls use fixed HTTPS API hosts, do not follow redirects, have a
15-second timeout and bound responses to 64 KiB. Incoming events use exact raw
bytes, HMAC-SHA512 and constant-time Web Crypto verification, with the optional
previous key. Signed JSON is also limited to 64 KiB, including chunked requests.
No raw card response or full notification is stored in the financial ledger.

If overlapping starts create unused provider trackers, the application exposes
only the one immutable reference saved for that order. It does not claim
provider-side create-call idempotency. If confirmation times out, preserve the
order and check it rather than starting another purchase.

If setup failed before a provider reference was saved, open the pending order
from your membership records and use **Retry this checkout**. There is no status
button until that order has a reference. Retry requires the same approved price
and duration and consent; a changed/unapproved price or suspended account cannot
prepare it.
An already bound invoice can still reopen its hosted checkout even after a
draft price changes. Do not create another order to investigate an uncertain
charge; contact Support with the saved order ID.

## Reviews, refunds and uncertain outcomes

Only a confirmed completed capture grants a period. Signed capture timestamps
are retained. Reconciliation without a capture timestamp starts a new period at
server confirmation time; validate this behavior with the real provider before
launch. Reporter-confirmed full refund/reversal takes precedence over a delayed
success notification. A failed attempt can later succeed on its saved tracker.

Partial refunds retain the period and produce a review event. A cumulative full
refund revokes it. A confirmed capture void reverses the period. Refund voids,
disputed states and unsupported provider states require operator review; a new
disputed/voided capture is not automatically granted. There is no complete
chargeback-resolution workflow or automatic revival after a voided refund.
Operators must reconcile these cases through the merchant portal and Support.

The Owner's order detail shows every deduplicated event, at most 25 per page,
and can **Check with payment provider** when the matching protected environment
is configured. This invokes the same merchant/reference/price validation as
customer confirmation. It never accepts a browser-selected amount or status.

For a review event, inspect the merchant portal and record an operator note
with explicit consent. The note is an immutable audit acknowledgement bound to
that exact event and fingerprint. Identical retries keep one note; stale,
conflicting or concurrently changed events require reloading. **Needs operator
review** finds events without an acknowledgement. An acknowledged note records
that the event was reviewed, not that a dispute/refund was resolved. Further
case follow-up belongs in Support/the provider portal. There is no payment,
refund or entitlement override. Do not enter card data or merchant credentials.

In paid mode, published public/external video links are rejected as unprotected
delivery. The same check closes new checkout before contacting the provider.
Use protected uploaded files for the paid catalog and test actual playback.
Samples remain free. This guard cannot revoke video already buffered or copied
by a viewer and does not implement DRM.

## Records, retention, recovery and rollback

Own payment history returns twenty live records per page, including each saved
duration; sandbox records and
internal tracker/event/account details are excluded. Completed-record downloads
require the matching signed-in account. Profile-data deletion retains financial
and security records; it does not erase a payment dispute or reset quotas. No
automatic financial-record purge or retention schedule is configured.

Own data exports add live payment records to the existing profile/list/history/
support data within the same 10,000-combined-row/5 MiB admission. Full owner
backups include all fourteen datasets, including billing orders/events and
annual settings. Catalog-only copies exclude billing/private plan settings.
Version-3 full backups preserve `period_months`, exact USD/PKR quotes and
operator notes in `audit_events`; clearing an ordinary
viewing profile does not erase them.
The offline recovery kit supports the exact older version-1/2 column sets with
the explicit twelve-month default; current version-3 records must contain their
duration. Unknown fields, unsupported currencies or durations are refused.
Media and saved-copy JSON bytes remain separate downloads. Runtime merchant
keys are absent from every database export.

Recover financial rows, deduplication keys, relations and account mappings on
isolated storage, not by overwriting production. Cross-host authentication IDs
need explicit verified mapping. Keep an independent source/database/media copy
and merchant reconciliation record. The automated restore exercise uses local
fixtures only; real-data recovery is still required.

For an incident, disable new checkout with trusted runtime settings, retain
pending invoices and all financial tables, reconcile provider outcomes and
announce the viewing policy. Returning `STREAM_VIEWING_MODE` to `free` restores
free playback and stops new customer purchases; it does not cancel already
created provider checkouts or refund payments. Keep approval/configuration as
needed to confirm historical live payments. Changing deployment code alone does
not cancel a provider transaction. Never drop the new tables to roll back UI.

## Protocol provenance and verification limits

Reviewed primary provider references on 4 October 2026; the Express Checkout
USD/minor-unit contract was checked again on 5 October 2026:

- <https://safepay-docs.netlify.app/build-your-integration/express-checkout/>
- <https://safepay-docs.netlify.app/payments/go-live-checklist/>
- <https://safepay-docs.netlify.app/developers/webhooks/webhook-types/>
- <https://safepay-docs.netlify.app/developers/webhooks/verify-hmac-signatures/>
- Official `@sfpy/node-core` 0.3.5 `Checkout.js` in the npm distribution,
  SHA-256 `d0e0f33154a1c26e0c4626591f0adc8ef5074376751657978844387db4c96a0d`.
  Its hosted `/embedded/` URLs were checked without adding a dependency.

`verify-billing.mjs` tests fresh-D1 rules and built-Worker privacy flows.
`verify-payment-provider.mjs` uses fixed local protocol fixtures with outbound
network blocked; it exercises both environments, signed bytes, customer forms,
quotas, returns, renewal/refund handling and paid delivery. Neither suite proves
actual provider acceptance, native audience reachability, browser checkout,
settlement, production traffic capacity or independent security certification.
