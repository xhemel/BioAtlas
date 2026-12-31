# Contributing to BioAtlas

Keep a change focused on one learning experience or maintenance task. Describe the problem and the result a student should see. A related issue is helpful when one exists.

## Before opening a pull request

Work in a branch from the latest `main`. Use a trusted checkout with Git, Python 3.10+, Node.js 22+ and either PyYAML or Ruby. The public preview and checks run without a course file. Keep private source material in a separate directory.

1. Edit the reader under `app/` or the local-file entry and sample content under `portal/`. Rebuild the generated public site when either changes.
2. Review the diff for accidental files. Do this before pushing. A public PR check cannot undo disclosure.
3. Run the preflight and describe the result. Use the staged check to review exactly what will be committed.

```sh
python3 -I -B tools/render.py
python3 -I -B tools/quality.py
python3 -I -B tests/test_quality.py -v
python3 -I -B tests/preview.py
git diff --check
```

The preview test starts a temporary loopback server. It uses Chrome, Chromium or an existing Python Playwright installation with Chromium. Only run it on your own work or a trusted checkout.

After staging your own files, run the following commands.

```sh
git diff --cached --stat
git diff --cached --check
python3 -I -B tools/quality.py --staged
```

## Write a reviewable PR

Use `type(scope): short description`. The scope is optional and the title can contain English or Chinese. Keep it within 100 characters. Use a lowercase type from this list.

```text
feat  fix  docs  style  refactor  perf  test  build  ci  chore  revert  content
```

Examples include `fix(reader): keep the glossary beside its sentence`, `test: cover backup recovery` and `docs: clarify local file loading`. Use `!` before the colon for a breaking change and add a `## Migration` section with recovery steps.

The [PR template](.github/pull_request_template.md) appears automatically. Keep the headings and replace the comments with your own observations.

| Section | What helps a reviewer |
| --- | --- |
| Summary | What changed, why, and an optional issue link |
| Verification | A reproducible command or action and its observed result. Explain any missing coverage |
| Visual evidence | For reader changes, include desktop and mobile or tablet observations. A public sample screenshot is optional. For internal changes, write `N/A —` and a specific reason |
| Privacy | Confirm the file review by checking the box after you complete it |

Use the public preview or synthetic examples for screenshots. Include information about keyboard focus, touch targets, wrapping and popovers when affected. Never attach a real progress export, course file, private lesson, test bank, personal note or access credential.

### Optional local draft

The helper writes a draft for review. It performs no GitHub operations. Use `--reviewed` only after checking the proposed files. Use the results you actually observed in place of the sample text.

```sh
python3 -I -B tools/proposal.py \
  --title 'fix(reader): retain focus after closing help' \
  --summary 'Return focus to the help button so keyboard users can continue.' \
  --verified 'Pressed Escape in File help and checked the active element.' \
  --visual 'Desktop 1360 and mobile 390 kept focus visible.' \
  --reviewed --out ../bioatlas-pr.md

python3 -I -B tools/quality.py --staged \
  --title 'fix(reader): retain focus after closing help' \
  --body-file ../bioatlas-pr.md
```

The output path must be new. Edit the draft and check it again before pasting the title and body into GitHub. The validator reads changed paths from the local diff or staged index. GitHub validates the entire proposed merge against its base.

## What the checks do

The local preflight is available in every checkout. The following GitHub events apply when the quality workflow is installed on the default branch. Check the [Actions tab](https://github.com/xhemel/BioAtlas/actions) for the active workflows.

| Event | Checks |
| --- | --- |
| PR opened, edited, updated, reopened or changed between draft and ready | Title, description, review evidence, public files, syntax, generated assets and trusted validator tests |
| Merge group | Proposed tree, generated assets and trusted validator tests |
| Push to main | Committed tree, validator tests, reproducible public build and browser smoke tests |

**BioAtlas quality** checks a PR by reading Git objects. It checks out the trusted base, parses changed content as data and compares generated output against the trusted renderer. It does not install dependencies from the PR, execute its scripts, start its server or publish a preview. The workflow has read-only repository permissions and uses a full commit ID for checkout.

A maintainer should review changes to workflows, the renderer, edition fingerprints and vendored libraries carefully. A renderer change that alters its output format may require a compatible transition in the trusted renderer first. Ensure the offline edition, CSP pin, ZIP and HTML fingerprints agree before supporting a new edition. Keep private edition bytes out of Git.

The first submitted version of a public PR is already visible. Review the contents locally before pushing. Checks detect common mistakes and cannot guarantee correctness or confidentiality.

## When a check fails

- **Incomplete title or description.** Edit the PR. The `edited` event checks the new title and description without a dummy commit.
- **Stale page output.** Run `python3 -I -B tools/render.py`, review generated files in `docs/` and include them with the source change.
- **Invalid code or configuration.** Run the preflight locally. Use `node --check` for an individual JavaScript file.
- **Merge snapshot changed.** Check the newest run. Resolve any merge conflicts, update the branch and retry.
- **Possible private file.** Stop and follow [the reporting guide](SECURITY.md). Deleting a file from the latest commit may leave earlier copies accessible.

## Release and recovery

GitHub Pages publishes the `docs/` directory on `main`. The quality workflow checks changes and has no deployment permissions. GitHub's built-in Pages deployment runs separately. Check both results on the same commit, then open the published homepage and verify the public preview.

For a regression, prepare a reviewed revert of the affected commit, regenerate the public assets if needed and check the preview again. Preserve bookmarks, vocabulary progress and existing backup keys. Avoid rewriting public history or clearing a learner's browser storage.
