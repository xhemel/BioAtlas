# BioAtlas

[![BioAtlas checks](https://github.com/xhemel/BioAtlas/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/xhemel/BioAtlas/actions/workflows/quality.yml)

[Open BioAtlas](https://xhemel.github.io/BioAtlas/) to try a biology question or look up a term in English and Chinese. Public examples leave your study record untouched.

BioAtlas 3.0 pairs an English interface with bilingual reading, interactive models, vocabulary practice and automatically scored questions. The personal edition contains 229 lessons in 26 chapters and 8 units, 1,811 terms, 573 practice questions and a separate index of 60 AP topics. The public website supplies the reader. The course and original documents stay private.

## Read on a personal device

1. Select **Open course file** and choose your original `BioAtlas-3.0.zip` or its `BioAtlas.html`. If your browser cannot open a ZIP, extract the file on your device first. An original 2.0 edition is also supported.
2. Choose **Remember on this device** before opening to keep a copy in this browser. This step is optional. Each edition must pass the reader's size and digest checks.
3. Start a lesson and select an English term in context. Practice recognition and spelling in **Vocabulary**. Retry errors in **Mistakes** and return for a delayed test when it is due.
4. Use **Study stats → Study data** to export a backup, restore a saved version in 3.0 or choose another edition. [Open the file picker directly](https://xhemel.github.io/BioAtlas/?choose=1) if needed.

The first time 3.0 opens on Pages it can copy compatible 2.0 progress from that browser. Later edits in the two editions remain independent. Export before switching devices or restoring a backup. Version 3 records new attempts individually and retains compatible earlier totals. An older reader cannot reconstruct 3.0 history.

## Privacy and storage

GitHub Pages reads the approved file on this device. It never uploads your edition or syncs progress to a server. Choosing **Forget course file on this device** removes the remembered copy while keeping the original file and study record. Browser cleanup can remove both browser copies and progress. Use a separate browser profile on a personal device and keep regular backups.

The authenticated hosted edition and the offline file are separate environments. Use progress export and import to move between environments. Never attach a private course, screenshot, source or progress export to a public issue or PR.

## Run the public entry locally

Use Python 3.10+ from a trusted checkout. Building the preview requires no personal file, course compiler or network fetch.

```sh
python3 -I -B tools/render.py --check
python3 -m http.server --bind 127.0.0.1 --directory docs 8000
```

Open [localhost](http://127.0.0.1:8000/). Outside local development, file verification requires HTTPS.

## Project boundaries

| Location | Responsibility |
| --- | --- |
| [Learn Atlas](https://github.com/xhemel/LearnAltas) | Shared reader, learning modules, scheduling, schemas, course tools and AI authoring workflow |
| [framework.lock.json](framework.lock.json) | Exact framework revision, runtime fingerprints and 2.0 compatibility assets |
| [portal/](portal/) | BioAtlas brand, public examples, edition digests and local loading |
| [tools/](tools/) and [tests/](tests/) | Static publishing, revision checks, privacy checks and browser tests |
| [docs/](docs/) | Published assets served by GitHub Pages |
| Personal workspace outside both public repositories | Editable `.lesson` and `.term` packages, question data, course map and originals |

For a private course change, start with [the authoring guide](https://github.com/xhemel/LearnAltas/blob/main/docs/authoring.md) and build the result in a private directory. The Pages entry accepts exact reviewed releases only. For a public reader change, follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Read the [privacy guide](SECURITY.md) before reporting an issue.

The original application is [MIT licensed](LICENSE). PDF.js carries its [Apache 2.0 license](docs/assets/pdfjs.LICENSE). Separately supplied materials retain their respective rights. BioAtlas is independent of the College Board.
