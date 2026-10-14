# Native player React review — v1.48.1

- Each setup owns its progress queue and listener lifetime; cleanup removes listeners and does not disable a later setup/cleanup replay.
- Current preferences use refs in asynchronous handlers, while account/device identity is captured for a given queue. Source IDs and device epochs bound its writes. Account changes remain guarded in the SDK/Windows main process.
- Initial native readiness is read after attaching listeners; resume happens once, without replay on buffering/status/metadata changes.
- Caption effects reset source data, cancel/suppress late results and keep account cancellation in the shared transport. Cleanup failure callbacks do not update an unmounted effect.
- Existing native controls, captions, keyboard shortcuts, labels, data saver/autoplay and responsive layouts are preserved. No visual redesign or new dependency is introduced.

Reviewed with the React best-practices guidance for effect lifetimes, primitive dependencies and current refs. Deterministic actual-component fixture coverage is in scripts/verify-native-playback.mjs. Real-device and hosted accessibility/interaction remain separate acceptance evidence.
