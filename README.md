# BioAtlas

[![BioAtlas checks](https://github.com/xhemel/BioAtlas/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/xhemel/BioAtlas/actions/workflows/quality.yml)

[Open the reader](https://xhemel.github.io/BioAtlas/) to try an interactive biology question or explore a term in English and Chinese. The reader pairs English AP vocabulary with bilingual explanations, visual models, automatically graded practice and a mistake review queue.

## Open your course

1. Select **Open course file** and choose your original `BioAtlas-2.0.zip` or the `BioAtlas.html` inside it. If your browser cannot decompress the ZIP, extract it on your device first.
2. On a personal device, choose **Remember on this device** before opening the file to store a copy in this browser. This is optional.
3. Start a lesson, switch the reading language or select a term in context. Learn words by meaning, recognition and spelling. Revisit missed questions in **Mistakes**.
4. Go to **Study stats → Study data** to export progress or move it to another device. Export before importing a backup because the import replaces the current record.

The supported 2.0 edition contains 8 units, 26 chapters, 229 lessons, 1,811 terms and 573 automatically graded questions. Its AP index maps 60 topics to the textbook. Public preview answers do not enter your study record.

## Privacy

The GitHub application reads your edition locally. It checks the file against the supported release before loading the course. Only the exact approved drawing modules can run. The reader does not upload the file or send progress to a server. The course, source documents and private question bank are supplied separately.

The browser saves progress locally. Choosing **Forget course file on this device** removes a remembered course copy while preserving the study record. Clearing browser data can erase both. Storage belongs to the web origin. Use a personal browser profile and keep a separate backup.

## Run the reader

Use Python 3.10+ from a trusted checkout. No package installation or course file is needed to build the public preview.

```sh
python3 -I -B tools/render.py
python3 -I -B tools/render.py --check
python3 -m http.server --bind 127.0.0.1 --directory docs 8000
```

Open [localhost](http://127.0.0.1:8000/). File verification uses Web Crypto, which requires HTTPS outside local development.

- `app/` contains the reader, interactive card framework, practice, glossary and study model.
- `portal/` contains original public examples, the local file picker and the supported edition fingerprints.
- `tools/render.py` builds the static files in `docs/`. Edit the source first, then regenerate.
- `build.py`, `textbook.py` and `curriculum.py` support private offline and server builds. They require the separate educational source set. Run those builds in a private workspace. Never publish their outputs, course files or personal backups.

## Contribute

Follow the [contributor guide](CONTRIBUTING.md) for local checks, a PR draft helper and release verification. Read the [privacy and reporting guide](SECURITY.md) before sharing files or screenshots. See [Actions](https://github.com/xhemel/BioAtlas/actions) for the current checks and Pages deployments.

## License

The original software is [MIT licensed](LICENSE). The PDF.js runtime includes its [Apache 2.0 license](vendor/pdfjs.LICENSE). Separately supplied learning materials retain their respective rights. BioAtlas is independent of the College Board.
