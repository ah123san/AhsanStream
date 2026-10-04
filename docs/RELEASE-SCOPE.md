# Defined paid web release — 4 October 2026

The owner has added annual paid memberships and a payment gateway to the web
release. Existing viewing must stay free until the owner deliberately activates
the finished, verified paid mode. The current code has no payment processor,
membership ledger, checkout, billing events or entitlement enforcement.
This document and the Owner's completion plan are planning controls, not those
features. Do not describe billing as implemented because this plan is published.

## Scope and finish rule

Finish the responsive web product with its current movie/series, profile,
preferences, own lists/history, staff, upload, support and backup capabilities,
plus **one annual membership plan and one suitable payment provider**. Preserve
the existing records, free mode, immutable migrations, verified identity and
native audience throughout development.

The acceptance milestones are defined once in `lib/release-plan.ts` and included
in the owner-only Launch & handover screen and downloadable review. All four
remain open. Existing seven buyer/launch requirements remain compatible.

| Milestone | Current state | Closure evidence |
| --- | --- | --- |
| Annual membership and payments | Not implemented; account, price and provider unconfirmed | Complete checkout/event/expiry/renewal/refund implementation, negative/concurrency tests, real sandbox results and live configuration review |
| Live sign-in and viewer audience | Supported Sites sign-in in source; hosted journeys unverified | Actual new-member, owner/staff/revocation/suspension and own-data checks; intended audience/domain and payment-event reachability |
| Devices, delivery and security | Local checks recorded; practical launch evidence outstanding | Real device and accessibility journeys, measured launch traffic/cost target, dependency and permission review |
| Recovery and final acceptance | Local fixture recovery recorded; real dataset exercise outstanding | Isolated real-data recovery, matching files/accounts/billing, dated journey results, operating and rollback instructions |

A milestone closes only with recorded evidence and no unresolved blocking
failures. Code changes and test counts alone do not close practical checks.
Once all four pass, call this **defined web release complete** and move optional
improvements into a later release. Do not keep adding optional polish to the
remaining work or change the finish rule without recording an owner-requested
scope change. Corrections needed to meet these criteria remain in scope.

Native mobile/desktop apps, automatic encoding/DRM, scheduled backup services,
additional gateways/plans/coupons/analytics and a specific buyer's migration are
later releases. They are not blockers for this web release. Direct app-owned
password/Google authentication is also not silently substituted for the current
Sites-managed login; document the supported flow and resolve any independent
authentication requirement explicitly before calling that requirement met.

## Planning estimate

An initial planning allowance is about **5–10 focused engineering/testing days**
for the remaining defined web release after the needed merchant, hosting, test
accounts and device/recovery inputs are available. This is an estimate rather
than measured remaining effort or a guaranteed calendar deadline. Provider
approval and owner decisions can add elapsed time; they do not mean continuous
development is running in the background. Re-estimate from actual results and
name any concrete blocker instead of reporting an invented completion percent.

## Next implementation: annual billing

Prioritize this before more optional list/UI polish. Implement payment-ready
data/model and free/paid access separation with free mode as the default, then
the selected provider's hosted checkout and verified event adapter. Keep
provider-specific transport separate from orders and membership rules. Do not
collect or store raw card details. Every paid state must originate from trusted
server identity, saved order values and confirmed provider records.

Acceptance includes:

- One clearly priced annual plan, with period/renewal terms and cancellation
  behavior visible before checkout. Confirm the actual price, currency and
  renewal policy with the owner; do not invent a price or enable recurring
  charges without the customer's informed consent.
- Server-created orders tied to the verified Site-scoped account, integer
  currency amounts and immutable price/period snapshots. No client-supplied
  email, amount, plan or return status can grant membership.
- Provider-hosted checkout and distinct pending, paid, failed, cancelled and
  uncertain states. A successful redirect is informational until a verified
  event or server reconciliation confirms the saved order.
- Signature verification of exact event bytes, bounded request bodies,
  deduplication and atomic entitlement writes. Reject mismatched account/order,
  currency/amount and malformed events. Exercise duplicate, concurrent and
  reordered deliveries, abandoned checkout and delayed confirmation.
- Server-side checks on watch pages, playback data and uploaded video requests
  including HEAD/ranges. Test free mode, paid expiry, renewal, suspension,
  preview and owner backup access. Public external media cannot be made private
  merely by hiding a Play button; eligible paid media needs protected delivery.
- Receipts and own payment/membership history, expiry, renewal/cancellation,
  refund and reversal handling, staff boundaries and auditable billing changes.
  Financial records must survive ordinary profile deletion where needed for
  reconciliation; document retention and include billing in recovery planning.
- Real provider sandbox tests, not only local mocked events. Test the external
  callback/event endpoint on the intended hosting: private Sites dispatch may
  block an unauthenticated gateway request. Do not publish a bypass token or
  change audience as a shortcut. Configure supported verified event delivery
  before live activation.
- Keep runtime merchant/webhook secrets out of source, client bundles and
  backup/downloadable reviews. Configure them through native hosting secret
  management. Incomplete configuration must not charge or grant paid access.

## Payment-provider findings and owner inputs

Safepay is a candidate for the owner's Pakistan business, not a selected or
connected account. Its official checkout page describes hosted one-time and
subscription payments. Its account guide separates sandbox tests from production
and requires onboarding/KYC approval before real payments. Stripe's current
merchant availability page does not list Pakistan as a supported payments
country; do not assume that a Pakistan-based owner can use a standard local
Stripe merchant account. Confirm the actual merchant eligibility and supported
annual renewal flow before implementing a provider-specific adapter.

Primary references checked on 4 October 2026:

- <https://safepay.pk/checkout>
- <https://safepay.pk/signup>
- <https://safepay-docs.netlify.app/>
- <https://stripe.com/global>

Needed owner inputs: the annual price/currency and renewal policy, an approved
merchant account with sandbox access, intended launch audience/domain and a
first-launch viewer/cost target. These inputs should not block independent
schema, entitlement, UI and negative-test implementation. Do not ask the owner
to paste secrets into a public form, source file or this document.

## Reporting each continuation

Report the milestone worked on, the concrete implemented change, checks passed
and the exact remaining blocker. Preserve this source and record progress rather
than rebuilding. Do not claim implementation completion for a planning update,
real device verification for local assertions, or launch readiness because a
deployment succeeded.
