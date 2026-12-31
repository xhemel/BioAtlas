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

The preflight uses Git to check that ignore rules still cover course files, study exports, private inputs and test evidence. An ignored file can still be staged explicitly. Always read the staged file list.

### Optional local course check

Maintainers who already have an authorized 2.0 edition can use it to test the built reader in a trusted checkout. Keep the file outside Git. Use a local Python environment with Playwright and its Chromium browser installed.

```sh
python3 -I -B tools/render.py --check
python3 -I -B tests/course.py /path/to/BioAtlas-2.0.zip
```

The command also accepts the original HTML file. It verifies the edition, loads the static reader from `docs/` in an offline browser and uses temporary profiles. By default it runs all three suites. Choose `--suite linked` for vocabulary, playback and retry checks, `--suite journey` for the study and recovery flows, or `--suite scan` for all lessons and graded items in both languages.

Keep this check on a personal machine. The command refuses to open a course in GitHub Actions. The public checks work without a course file. Use only a brief, non-sensitive result in a PR and keep test output and screenshots private.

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

Choose a new path outside the repository. Edit the draft and run the check again before pasting your title and body into GitHub.

**Checking a branch with existing commits.** Refresh your local copy of the target branch before drafting. For a normal clone, run `git fetch origin main`. For a fork, fetch the upstream repository instead. A title and body check includes changes since your branch split from main, even if the index is now clean. The tool looks for `upstream/main`, `origin/main`, then `main`. It prints the chosen reference and shared commit, without fetching anything. Pass `--base upstream/main` or an explicit commit to select a different base.

With `--staged`, only the index and existing branch commits count. Without it, the checker includes unstaged changes and untracked public files. GitHub checks the proposed merge against the current target. Resolve conflicts and check again after updating a branch.

## What the checks do

The [BioAtlas checks workflow](.github/workflows/quality.yml) runs on the following events. Use the [Actions tab](https://github.com/xhemel/BioAtlas/actions/workflows/quality.yml) to find the latest result for your commit.

| Event | Checks |
| --- | --- |
| PR opened, edited, updated, reopened or changed between draft and ready | Title, description, review evidence, public files, syntax, generated assets and trusted validator tests |
| Merge group | Proposed tree, generated assets and trusted validator tests |
| Push to main | Committed tree, validator tests, reproducible public build and browser smoke tests |

**BioAtlas quality** checks a PR by reading Git objects. It checks out the trusted base, parses changed content as data and compares generated output against the trusted renderer. It does not install dependencies from the PR, execute its scripts, start its server or publish a preview. The workflow has read-only repository permissions and uses a full commit ID for checkout.

A maintainer should review changes to workflows, the renderer, edition fingerprints and vendored libraries carefully. A renderer change that alters its output format may require a compatible transition in the trusted renderer first. Ensure the offline edition, CSP pin, ZIP and HTML fingerprints agree before supporting a new edition. Keep private edition bytes out of Git.

Before merging, match the latest **BioAtlas quality** result to the proposed commit, read the diff and check the evidence from the submitter. A successful static check alone cannot confirm the behavior of the new code on a device. Unresolved merge conflicts can prevent a PR run from starting. A missing, cancelled or outdated run does not count as a pass.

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
