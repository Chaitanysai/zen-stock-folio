# Risks
| Severity | Risk | Control and verification |
|---|---|---|
| Critical | Production Firebase or broker writes | Config omitted, Vite locked, no service calls initiated. Direct scripts remain unsafe outside that boundary. |
| High | Browser snapshots reused | Separate origin configured. Fresh profile and runtime separation still untested. |
| High | Incomplete recovery | Local legacy archive observed only. No verified Firestore backup. |
| High | Deployment from copied repository | No remote, workflows or live bindings copied. |
| Medium | Local dependency drift | Installed package metadata compared to lock. File provenance not independently authenticated. |
| Medium | Original process conflicts | No listener seen on checked ports during discovery. Process attribution unavailable. |
