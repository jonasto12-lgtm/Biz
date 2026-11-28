# Example: top three risks

1. **Agent can push malicious code.** Mitigation: server-side allow-list, propose/approve with hash, super_admin only, functions folder not editable.
2. **USAspending slow or down.** Mitigation: Blobs cache with 7-day TTL, stale fallback, local score still shown.
3. **Scoring math drifts from the docs.** Mitigation: pure modules with to-the-cent tests from docs/05.
