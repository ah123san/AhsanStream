# Paid launch — setup needed to finish this same release

Owner decision, 7 October 2026: paid launch remains in the current release.
Default requested draft prices are $1 USD monthly and $10 USD yearly, with
manual renewal. Existing viewing stays free until deliberate verified activation.
No merchant or hosting account is created or charged by this document.

## Provide these facts, without posting secrets in chat

1. Which payments-permitted hosting account will own the live application?
   The present build uses a Cloudflare Worker with D1/R2. A different runtime
   needs an explicit port and target-environment checks. Keep the existing Site
   and its backup until an isolated target copy and rollback pass.
2. Is there an approved Safepay merchant account with sandbox access? The
   existing implemented adapter is Safepay; another gateway needs an explicit
   adapter selection. Confirm that the merchant accepts the requested USD
   prices, fees and one-month/one-year manual renewals. Local protocol tests
   do not establish merchant approval or successful real transactions.
3. Which intended domain/audience and actual test accounts will be used?
   Merchant callbacks need a publicly reachable, verified signed-event endpoint
   on permitted hosting. Never publish a native Sites bypass token to make
   private dispatch reachable.

Actual credentials must go into the chosen host's secret settings. Use the
variable names in `.env.example` and `BILLING.md`; do not paste keys in this
file, a public form, source, the handover ZIP or chat. Existing native runtime
revision 0 contains no configured entries or actual merchant keys.

## Migration must preserve identity and data

The current Site-scoped authenticated IDs and managed sign-in authority do not
automatically transfer to another host. Do not trust client-supplied
`oai-authenticated-user-*` headers on an ordinary external web server. Agree a
supported verified identity flow and explicit mapping before any data import.
Owner appointment must use a verified stable identity; matching an email or
receiving a source ZIP is insufficient. Preserve historical account and invoice
IDs, original migrations and media references. Do not silently replace the
current authentication stack, recreate the Site or overwrite live records.

## Acceptance order

1. Prepare an isolated owned hosting copy, storage, verified sign-in and
   explicit identity/media mapping. Restore current records/files there and
   prove Owner access. Keep original hosting free and available.
2. Configure approved sandbox settings on that target. Check actual monthly
   and yearly checkout, signed/delayed/duplicate events, amount/currency/account
   mismatches, uncertain states, renewals/expiry/refunds and protected delivery.
3. Check the actual phones/tablet/desktop, new viewer, staff appointment/removal,
   suspension/sign-out, own-data separation and expected launch traffic/cost.
4. Run isolated actual-data/file/provider recovery and the Owner walkthrough.
   Review the resulting live configuration and agree on cutover/rollback.
5. Activate reviewed live paid mode only on permitted hosting after passing
   evidence. A browser success return does not grant paid access by itself.

These steps implement the existing four acceptance milestones; they add no
optional feature or fifth stage. Missing account access/merchant approval is a
specific Blocked input, not a reason to keep adding unrelated code. Read
WRAP-UP.md, RELEASE-SCOPE.md, BILLING.md, HANDOVER.md and the Owner A–Z guide.

Current official Sites boundary, checked 7 October 2026:
https://learn.chatgpt.com/docs/sites — financial transactions unsupported.
