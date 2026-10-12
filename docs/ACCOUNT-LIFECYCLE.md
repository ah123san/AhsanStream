# Account data and access

## Owner controls

1. Open Users & permissions and compare the person's verified email and Account ID.
2. To remove staff rights only, choose Member and save the confirmed role.
3. To block viewing/staff access while retaining data, choose Suspended, check Apply this access change and Save access. App keys are revoked. Choose Active later to restore access; reconnect apps.
4. To delete viewing data too, choose Delete viewing data & disable access. Review the retained records, type the displayed email, confirm and submit.
5. A confirmed result returns to the selected account with a success notice. A changed account/ownership produces a conflict or permission error; refresh and review before retrying.

The owner account is protected. Removal does not delete the Google/ChatGPT login, transfer hosting ownership, remove a Sites invitation, erase invoices/audit records or delete uploaded content. The suspended stable member record prevents a subsequent login from automatically rejoining. The Owner may explicitly restore Active access, but deleted viewing data requires a separately reviewed backup restore.

## Member controls

Settings → Account access → Close my website account offers Download my data first. A verified member must confirm their displayed email and data deletion. Closing suspends website access and removes staff rights as well as viewing data/app keys. A member cannot target another user; native viewer credentials cannot close an account.

Delete website data under Privacy remains a separate action. It clears viewing data and disconnects apps while retaining current access. It does not claim permanent account erasure.

## Records and recovery

Deleted: own profile/preferences, saved list, progress, own support tickets and their replies. Revoked: pending activation hashes and connected bearer hashes. Retained: stable member ID, email/name, suspended access, recorded security/admin activity, billing orders and verified events, other users' records, catalog and uploads. Staff replies in another person's ticket remain part of that conversation.

All guarded deletion, revocation, suspension and audit recording share one transaction. The Owner's role and target snapshot are checked at commit. No new table, database migration or export-format change is required. Restoring an old backup can also restore old access states; review member status and revoke old sessions before any actual cutover. This release performs no production deletion or restoration on existing accounts.
