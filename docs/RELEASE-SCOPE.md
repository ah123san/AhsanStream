## Current scope amendment — 8 October 2026

Real Android, iPhone/iPad and Windows applications are required by the Owner. Earlier optional-native wording below is historical and superseded. The shared viewer API/SDK is implemented; app delivery and real hosted/device acceptance remain. See [Platform delivery](PLATFORM-DELIVERY.md). Payments remain deferred.

# Defined paid web release — scope set 4 October, amended 5 October 2026

The owner has added paid memberships and a payment gateway to the web
release. Existing viewing must stay free until the owner deliberately activates
the finished, verified paid mode. Release 29 implements annual draft pricing,
the order/event ledger, own payment history/export, customer checkout, owner
sandbox tests, a Safepay adapter, exact signatures, reconciliation and protected
uploaded-video access. These are locally verified application features. No
merchant account, real runtime keys or live release approval is configured.
On 5 October the owner explicitly requested $1 USD monthly and $10 USD yearly,
so release 38 implements both manual-renewal drafts throughout checkout, ledger,
expiry, receipts and recovery. Actual provider acceptance of these prices and
hosted/device acceptance remain open.

## Scope and finish rule

Finish the responsive web product with its current movie/series, profile,
preferences, own lists/history, staff, upload, support and backup capabilities,
plus **monthly and yearly manual-renewal plans and one suitable payment provider**.
The second duration is an explicit owner-requested scope amendment, not an
extra completion milestone. Preserve
the existing records, free mode, immutable migrations, verified identity and
native audience throughout development.

The acceptance milestones are defined once in `lib/release-plan.ts` and included
in the owner-only Launch & handover screen and downloadable review. All four
remain open. Existing seven buyer/launch requirements remain compatible.

| Milestone | Current state | Closure evidence |
| --- | --- | --- |
| Monthly/yearly membership and payments | Both owner-requested USD drafts and duration snapshots implemented and locally verified; actual merchant/price acceptance and live configuration unconfirmed | Real sandbox checkout for each duration, mixed renewals/events/refunds, reachable verified delivery, price/renewal approval and protected live configuration review |
| Live sign-in and viewer audience | Supported Sites sign-in in source; hosted journeys unverified | Actual new-member, owner/staff/revocation/suspension and own-data checks; intended audience/domain and payment-event reachability |
| Devices, delivery and security | Local checks recorded; practical launch evidence outstanding | Real device and accessibility journeys, measured launch traffic/cost target, dependency and permission review |
| Recovery and final acceptance | Local fixture recovery, original-upload fingerprints and an Owner offline recovery-check kit are available; actual hosted dataset exercise outstanding | Isolated real-data recovery, matching files/accounts/billing, dated journey results, operating and rollback instructions |

Release 34 strengthens recovery evidence without adding a milestone: newly
completed uploads preserve original server-computed chunk fingerprints,
version-2 exports retain them and the offline kit detects same-size damaged
downloads. Exact older version-1 exports remain supported, with legacy media
explicitly unverified/Partial. This does not substitute for isolated hosted
recovery, native identity/provider mapping or real playback.

Release 35 corrects reproduced upload-body failures within the existing security
milestone. Shared validation refuses malformed/oversized parts, interruption has
safe retry guidance and stalled cancellation cannot hold the response. Finite
body-read deadlines and request-abort cleanup also apply to existing form/JSON
flows. Successful valid retries preserve original fingerprints and permissions.
It adds no milestone or optional product; actual hosted/device/provider/recovery
acceptance remains open.

Release 36 corrects a reproduced delayed staff-write revocation gap within the
existing security milestone: current permission is checked after body reads and
at catalog/upload/support commit or destructive reservation. It introduces no
new milestone or optional product. Already-issued storage I/O is not rolled
back; denied upload metadata stays unpublished and recoverable. Actual native
sign-in/audience and practical acceptance remain open.

Release 37 completes the fourth milestone's operating-guide deliverable: 23
Roman Urdu topics, protected native reading/download, matching source manual,
Owner walkthrough worksheet and concrete recovery/rollback/cutover steps.
The actual current native table pages also pass a six-record, 14-dataset local
SQLite rehearsal; its overall result is Partial, with zero own media and no
hosted import/identity/provider test. A native-page projection is not an actual
HTTP export or atomic snapshot. This does not close the hosted recovery stage
or add a milestone. The remaining inputs are the real launch catalog/files,
an agreed isolated destination and actual hosted account/provider journeys.

Release 38 implements the owner's 5 October monthly/yearly scope amendment.
The requested $1/$10 USD drafts are shown in accessible native pricing cards;
viewing remains free. Each order snapshots its original currency, amount and
one- or twelve-month duration. Signed confirmation, mixed renewals, retries,
receipts/exports, full refunds and recovery preserve that snapshot. The new
constant-default duration migration is appended after the earlier nine immutable
migrations. Version-3 exports retain durations; exact version-1/2 recovery uses
the known twelve-month default. This completes the two-plan application work,
not real merchant onboarding, payment acceptance or practical launch evidence.

Release 39 advances the existing access/security and recovery milestones with
current-permission enforcement. An opening local Worker reproduced admin page
access with invalid staff status and a pending staff appointment succeeding
after a controlled Owner ID change. Both are corrected. Unknown role/status
records remain restricted; a confirmed Owner can explicitly repair each field
against the exact old snapshot. Owner settings, staff, recovery, backup and
payment-review mutations check current permission in their final transaction or
destructive reservation. Incomplete saved-copy removal has a visible Finish
removal retry. The pinned dependency tree was audited again; one build-tool
advisory remains open with no published patch, and production selection has no
reported findings. These are recorded application/review deliverables, not
actual new-account sign-in, device, payment or isolated-hosted recovery evidence.
No milestone, price, audience, schema or dependency change is added.

Release 40 corrects reproduced account-write/privacy failures within the same
access and security milestones. An opening local Worker still saved viewer
profile/preferences/list/history requests after suspension during body input,
failed explicit settings saves for malformed stored JSON, and recorded progress
after history was disabled just before commit. Current viewer permission now
guards each mutation. Exact preference snapshots protect pending history and
merge concurrent settings; finite conflicts give retry feedback, while explicit
valid saves repair legacy non-object/malformed documents without replacing
profile metadata. Valid unknown preference fields and supported suspended
own-data/Support exceptions remain. The operating guide records these behaviors.
The same current-viewer boundary guards customer checkout after input, at invoice
reservation and before provider preparation/resumption/status requests. An
approved local gateway fixture reproduced a pending customer start succeeding
after supported suspension; it is now denied without a new invoice/provider
call. Verified financial facts remain independent of later viewing suspension.
This adds no feature/milestone, audience, schema, dependency or payment change;
actual hosted/device/provider/recovery acceptance is still required.

A milestone closes only with recorded evidence and no unresolved blocking
failures. Code changes and test counts alone do not close practical checks.
Once all four pass, call this **defined web release complete** and move optional
improvements into a later release. Do not keep adding optional polish to the
remaining work or change the finish rule without recording an owner-requested
scope change. Corrections needed to meet these criteria remain in scope.

Native mobile/desktop apps, automatic encoding/DRM, scheduled backup services,
additional gateways/other plans/automatic debits/coupons/analytics and a specific buyer's migration are
later releases. They are not blockers for this web release. Direct app-owned
password/Google authentication is also not silently substituted for the current
Sites-managed login; document the supported flow and resolve any independent
authentication requirement explicitly before calling that requirement met.

## Planning estimate

### Current hosting boundary, checked 7 October 2026

Official Sites documentation lists financial transactions as unsupported.
Keep this Site free and do not connect merchant keys or enable paid checkout
here. The preserved provider/ledger implementation requires permitted hosting
and verified identity/data/event mapping for real sandbox/live acceptance.
This is a concrete deployment boundary within the existing payment milestone,
not an extra feature or a fifth milestone. See
<https://learn.chatgpt.com/docs/sites> and `CURRENT-PLATFORM-LIMITS.md`.

On 7 October the owner requested final wrap-up and explicitly selected paid
launch in this same release. Do not silently defer or remove real paid
acceptance. Freeze optional additions and
use `WRAP-UP.md` plus the Owner operating sequence to finish this release.
The current internal deliverables are the existing feature implementation,
verified fixes, operating/recovery instructions and preserved source/data
handover. The four actual acceptance milestones above remain unchanged.

No elapsed-time guarantee or completion percentage is inferred from check
counts. The concrete dependencies are permitted payment hosting/merchant access,
real test accounts and intended audience, actual launch media/devices/traffic
and isolated hosted recovery. If an input is unavailable, record Blocked and
its exact input. Do not extend the work with optional features or repeat tests
against unchanged inputs solely to fill another session.

## Membership billing implementation and remaining acceptance

This release prioritizes billing rather than more optional list/UI polish.
Provider-specific transport is separate from orders and membership rules; free
mode remains the default. Customer checkout is closed without approved live
configuration, the exact saved-prices approval token and protected catalog
delivery. Raw card details are not collected. See `BILLING.md` for configuration,
implemented behavior, review cases, limits, recovery and rollback.

Acceptance includes:

- Two clearly priced plans, with calendar duration, renewal terms and
  cancellation behavior visible before checkout. The owner requested $1/$10
  USD drafts; confirm actual provider acceptance, fees and the manual policy.
  Do not convert old invoices or enable recurring
  charges without the customer's informed consent.
- Server-created orders tied to the verified Site-scoped account, integer
  currency amounts and immutable price/period snapshots. No client-supplied
  email, amount, duration or return status can grant membership. The browser
  only selects an available named server plan.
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
monthly/yearly purchase flow before activating the implemented adapter. The
code supports one-time calendar-month/year purchases with manual renewal;
recurring debits are not
implemented or offered. Protocol verification uses primary documentation and
the official SDK URL contract, with synthetic local responses rather than a
real merchant account.

Primary references checked on 4 October 2026:

- <https://safepay.pk/checkout>
- <https://safepay.pk/signup>
- <https://safepay-docs.netlify.app/>
- <https://stripe.com/global>

USD cents on `/order/payments/v3/` were checked against the official Express
Checkout guide on 5 October 2026. That protocol documentation does not establish
merchant eligibility, successful $1/$10 payments or profitability after fees.

Needed owner inputs: an approved merchant account with sandbox access and
actual acceptance of the requested USD prices/manual renewal, intended launch audience/domain and a
first-launch viewer/cost target. These inputs should not block independent
schema, entitlement, UI and negative-test implementation. Do not ask the owner
to paste secrets into a public form, source file or this document.

## Reporting each continuation

Report the milestone worked on, the concrete implemented change, checks passed
and the exact remaining blocker. Preserve this source and record progress rather
than rebuilding. Do not claim implementation completion for a planning update,
real device verification for local assertions, or launch readiness because a
deployment succeeded.
