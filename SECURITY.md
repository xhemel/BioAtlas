# Private materials and security reports

The public BioAtlas repository contains the reader and independent examples. Textbook files, course drawings, extracted text, question banks, personal study records and access credentials must stay out of Git, public issues, Actions logs and PR attachments. This includes encrypted archives and screenshots that reveal private material.

If you suspect a disclosure or security issue, stop sharing the affected material. Use GitHub's private vulnerability reporting option if the repository offers it, or contact the maintainer through an established private channel. Share only the minimum non-sensitive reproduction steps. Do not open a public issue with sensitive details.

Maintainers should confirm the scope, revoke affected access where appropriate and coordinate remediation before public discussion. A later deletion does not remove earlier copies. Use sample data when validating a fix.

The Pages build stores study progress on the device. Browser storage can be cleared and can be read by other pages on the same origin. Use a private browser profile on a personal device. Export a backup before moving devices or clearing browser data.

## Edition boundaries

The file picker accepts the reviewed ZIP or HTML by size and SHA-256. These values identify the expected edition. They do not grant permission to distribute it. The 3.0 reader takes its framework from the pinned public runtime. Lesson-specific JavaScript runs inside an isolated frame. Treat custom code as reviewable software before using it, including during local preview. Never publish a hosted subject build under `docs/`.

Version 2 and version 3 keep distinct local progress slots on Pages. Forgetting a remembered course does not remove study records. A private server is responsible for protecting every resource and the study service. No server credentials or personal records belong in this repository.
