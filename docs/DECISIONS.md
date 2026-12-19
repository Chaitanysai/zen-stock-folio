# ZF-002 update

Owner approved local emulators and synthetic data. Use existing installed components directly, no network downloads. A fixed Miniflare port timed out, so a dynamically assigned loopback port and 8789 bridge are used. Keep live integrations disabled and production builds locked. No implementation of redesign approved.

## Historical ZF-001 record

# ZF-001 decisions
Authorized by the task: create a sibling copy from disk so uncommitted edits and deletions survive. Exclude production identities and risky history. Use a standalone local Git repository with no remote or workflows. Original history stays in app. docs/original.sha256 records pre-isolation copies. docs/working-tree.txt records tracked changes and selected untracked files.

Keep the frontend locked until safe services exist. The owner has not approved a new database, data transfer, fixtures, remote changes or redesign. Obtain approval before the next phase.
