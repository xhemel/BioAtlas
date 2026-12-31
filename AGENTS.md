# BioAtlas contributor instructions

This repository owns the BioAtlas Pages entry, public samples, verified reader assets and the local file adapter. The student interface stays in English. Reading language and glossary content follow the learner's choice.

## Pick the correct workspace

- For a shared feature or AI workflow, use [Learn Atlas](https://github.com/xhemel/LearnAltas) and read its [author instructions](https://github.com/xhemel/LearnAltas/blob/main/AGENTS.md). Pull the reviewed runtime into this project through the lockfile.
- For a textbook, term, question, subject-specific card or AP mapping, edit the authorized private subject workspace using the Learn Atlas tools. Preserve IDs. Use the supplied English text and complete Chinese translation, retain scientific vocabulary in English, and distinguish authored explanations from quotations.
- Keep private source files, lessons, terms, question banks, exports, credentials and their screenshots outside both public repositories. The portal stores only approved edition fingerprints.

## Change and verify

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Keep the original layout, text hierarchy, touch and keyboard behavior. Use original sample data to exercise the public preview. Check desktop, tablet and a narrow phone, including focus restoration and language changes. Never reset a learner's progress to make a test pass.

Edit `portal/` first. Regenerate `docs/` with `python3 -I -B tools/render.py`. Shared runtime bytes are pinned to an exact revision and verified separately. Maintain compatibility with the existing 2.0 file, including its progress key.

Run the local checks on your own trusted checkout. Review every staged path before a push. Inspect external proposals as data only. Do not execute third-party PR code or post an unattended PR. Use the PR template, describe observed test results and keep personal evidence private.
