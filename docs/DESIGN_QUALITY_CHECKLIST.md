# Review gate for each proposed change

- [ ] Reconcile the same fixture across dashboard, table, chart, labels and spoken values. Check closed, stale, missing, true zero, negative, huge and fractional cases.
- [ ] Verify both themes at 320, 390, 768, 1024 and 1440. Test 200% zoom, long names, fallback fonts, mobile keyboard, date field, safe areas and scroll containment.
- [ ] Check hierarchy without gradients. Remove repeated controls, empty decoration, false affordances and mixed icon weights. Use real series or explicit unavailable states.
- [ ] Confirm heading order, keyboard sequence, visible focus, Escape and return, table headers, touch access to tooltips, text alternatives, contrast and reduced motion.
- [ ] Compare empty, sample and dense screenshots with emulator artifacts marked separately. Record defects by ID and retest.
- [ ] Run scoped tests, both type checks, lint and guarded build. Record inherited failures separately. Verify local origin allowlist, no credentials, package drift or deployment.
- [ ] Obtain independent visual review and owner sign-off. Record exceptions and rollback path before expansion.
