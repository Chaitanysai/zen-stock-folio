# ZF-001 decisions
Authorized by the task: create a sibling copy from disk so uncommitted edits and deletions survive. Exclude production identities and risky history. Use a standalone local Git repository with no remote or workflows. Original history stays in app. docs/original.sha256 records pre-isolation copies. docs/working-tree.txt records tracked changes and selected untracked files.

Keep the frontend locked until safe services exist. The owner has not approved a new database, data transfer, fixtures, remote changes or redesign. Obtain approval before the next phase.
