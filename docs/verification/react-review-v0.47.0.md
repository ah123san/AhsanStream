# React source review — v0.47.0

Reviewed the connection-related mobile session/Connect components, desktop renderer session/Account, and website Connected apps page against the React best-practices skill.

- Server page resolves independent identity/query and account/device reads in parallel. Validated sign-in context is preserved; private account/device rendering remains dynamic.
- Stable SDK/connection-flow instances use memoization. URL listeners and desktop connection subscriptions have explicit cleanup. Generations reject late account/settings responses after disconnect or replacement connection.
- Settings merge with functional state updates. Connection storage and redemption remain in the shared queue or the Electron main process, not in render work. Browser fields/links do not contain a viewer bearer or verifier.
- Website labels, confirmation and form feedback are retained. Mobile inputs use the existing labeled Input/Button/ErrorBox helpers. Desktop manual-code fallback uses native disclosure and labeled controls. User-clicked app return retains manual recovery guidance.
- No new dependency, barrel import, rendering framework, speculative memoization, or unrelated component rewrite was introduced.

Scope: source review and isolated adapter behavior. Visual browser QA, screen-reader usability, actual touch/keyboard behavior, and physical OS URL dispatch have not been accepted in this Linux environment. See APP-CONNECTION-ACCEPTANCE.md for the remaining gates; no accessibility/device certification is claimed.
