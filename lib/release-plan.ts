/** Fixed paid-web release scope. These are open acceptance milestones, not
 * completed checks, measured capacity or a background-work schedule. */
export const paidWebReleasePlan = {
  id: 'paid-web-v1',
  scope: 'Responsive streaming website with monthly and yearly membership plans',
  currentStage: 'working_prelaunch',
  viewingRemainsFree: true,
  billing: {
    implementation: 'ledger_checkout_and_delivery_controls',
    livePaymentsActive: false,
    gatewayConfirmed: false,
    planPrices: {currency:'USD',monthlyMinor:100,yearlyMinor:1000,status:'owner_requested_drafts'},
    providerPricesAccepted: false,
  },
  completionRule: 'Complete this release only when every milestone has recorded passing acceptance evidence. New optional features belong to a later release.',
  milestones: [
    {
      id: 'annual-billing',
      title: 'Monthly/yearly membership and payments',
      status: 'Implemented locally; real provider acceptance remains',
      detail: 'Owner-requested $1 USD monthly and $10 USD yearly drafts, customer checkout, owner sandbox tests, immutable price/duration records, exact signed-event verification, history/receipts/export, mixed renewals/refunds and uploaded-video membership guards are implemented and locally verified. Customer actions check current permission at invoice reservation and before provider requests. No merchant keys or live approval are configured. Keep viewing free until real provider, hosting and device acceptance is recorded.',
      acceptance: [
        'Sandbox success, failure, cancellation and uncertain payment results are verified against the saved order; a browser return alone never grants access.',
        'Duplicate or reordered events cannot grant access twice. Test both durations, mixed renewals, calendar-month boundaries, wrong accounts/amounts/currencies, invalid signatures, expiry, refunds and reversals.',
        'Membership checks protect website playback and uploaded video delivery on the server; staff preview and owner backups retain their permissions.',
        'An approved merchant account accepts both reviewed prices/currency and manual renewal terms; runtime secrets and a reachable verified event endpoint are configured before live activation.',
      ],
      ownerInputs: ['Provider acceptance of the requested USD prices and manual renewal policy', 'Approved payment-provider account and sandbox access'],
    },
    {
      id: 'live-access',
      title: 'Live sign-in and audience access',
      status: 'Application permissions verified locally; hosted journeys required',
      detail: 'Recognized active accounts, explicit Owner repair of invalid account states and current-permission guards on Owner controls plus viewer profile/settings/list/history writes are locally verified. Settings preserve concurrent sections; progress respects current privacy at commit. Verify actual hosted sign-in, appointment/revocation and a new member on the intended audience separately.',
      acceptance: [
        'A new viewer can sign in through the supported provider, use their own profile and settings, and cannot open staff pages or another account’s data.',
        'Verify owner appointment/revocation, suspension and sign-out with actual hosted accounts. Record the supported login flow clearly.',
        'Confirm the launch domain/audience and external payment-event delivery without sharing a platform password or bypass token.',
      ],
      ownerInputs: ['Intended launch audience/domain', 'Actual test accounts'],
    },
    {
      id: 'device-performance-security',
      title: 'Devices, delivery and security',
      status: 'Practical verification required',
      detail: 'Check the finished flows on real phones, tablet and desktop, then measure the intended first-launch traffic and cost.',
      acceptance: [
        'Verify actual playback/seeking/captions/resume, mobile navigation, readable layouts, keyboard access, focus and screen-reader labels.',
        'Measure delivery for a recorded launch traffic target; record buffering/errors and storage/bandwidth costs rather than infer capacity from local checks.',
        'Review current dependency advisories, hosted permissions, private-media caching, checkout/event abuse and regressions with findings and decisions recorded.',
      ],
      ownerInputs: ['Owned or licensed launch catalog', 'Expected first-launch audience and cost budget'],
    },
    {
      id: 'recovery-acceptance',
      title: 'Recovery and final acceptance',
      status: 'Real-data exercise required',
      detail: 'An Owner-only offline kit can rehearse exported records in temporary SQLite and check separate downloaded files. Recover the agreed real dataset on isolated hosting, verify identity/media/provider behavior there and close the web release against a dated acceptance record.',
      acceptance: [
        'Keep source, database and media copies separately; verify catalog, files, account mapping and billing records on an isolated recovery copy.',
        'Record successful movie/episode, profile/settings, list/history, staff, support, backup and payment journeys, with no unresolved release-blocking failures.',
        'Keep operating instructions, remaining nonblocking findings and rollback steps. Then mark the defined web release complete.',
      ],
      ownerInputs: ['A real recovery dataset and separate destination', 'Final acceptance review'],
    },
  ],
  requiredClients: {
    ownerConfirmedAt:'2026-10-08',
    targets:['Android phone/tablet app','iPhone/iPad app','Windows desktop app','Mobile/tablet/desktop website'],
    sharedService:'Existing verified accounts, profiles, catalog, list, preferences and progress',
    implementation:'Viewer API and shared SDK implemented; native applications and hosted/device acceptance remain',
    complete:false,
  },
  laterReleases: [
    'Automatic video encoding, DRM and scheduled backup services',
    'Additional payment gateways, other plans, automatic debits, coupons or advanced business analytics',
    'A buyer-specific ownership/hosting migration when a sale is arranged',
  ],
} as const;
