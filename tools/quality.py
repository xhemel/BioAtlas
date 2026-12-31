"""One deterministic preflight for a trusted checkout and read-only PR validation."""
import argparse
from pathlib import Path
import os
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import policy
import proposal
import trees

WORKFLOW = ".github/workflows/quality.yml"
TEMPLATE = ".github/pull_request_template.md"


def review(snapshot):
    files = snapshot.files
    errors, warnings = [], []
    if snapshot.proposal:
        errors.extend(proposal.validate(*snapshot.proposal, snapshot.changed))
    for path, blob in sorted(files.items()):
        problems = policy.text_issues(path, blob)
        if not problems:
            problems = policy.check_syntax(path, blob)
        for message in problems:
            # Never print contents or a private file name from a proposal.
            if policy.path_problem(path) or "private material" in message:
                label = "Public files"
                if path.startswith(("app/", "tools/", "portal/", "docs/")) and not policy.path_problem(path):
                    label = path
            else:
                label = path
            errors.append(f"{label} — {message}")
    if WORKFLOW not in files:
        errors.append("Restore the BioAtlas quality workflow.")
    elif len(files[WORKFLOW]) <= 128 * 1024:
        trusted = (Path(__file__).resolve().parents[1] / WORKFLOW).read_bytes()
        errors.extend(policy.workflow_issues(files[WORKFLOW], b"tools/verify_runtime.py" in trusted))
    if not trees.ignores_exports(files.get(".gitignore")):
        errors.append("Restore .gitignore coverage for BioAtlas exports, private sources and test evidence.")
    template = files.get(TEMPLATE, b"").decode(errors="replace")
    if (not {"summary", "verification", "privacy", "visual evidence"} <= proposal.sections(template).keys()
            or f"- [ ] {proposal.CHECK}" not in template):
        errors.append("Align the PR template headings and the unchecked privacy confirmation with the validator.")
    build_errors, notices = policy.check_build(files, snapshot.changed)
    warnings.extend(notices)
    if any(n.startswith(".github/workflows/") for n in snapshot.changed):
        warnings.append("Workflow files changed. Review triggers, permissions and pinned actions before merging.")
    errors.extend(build_errors)
    return list(dict.fromkeys(errors)), warnings


def report(errors, warnings, ci=False):
    status = "failed" if errors else "passed"
    heading = f"BioAtlas quality {status}"
    print(heading)
    for name, rows in [("error", errors), ("warning", warnings)]:
        for item in rows[:40]:
            prefix = f"::{name}::" if ci else f"{name.upper()} "
            print(prefix + item)
    if errors:
        print("Review CONTRIBUTING.md. Edit the PR description or correct the files and push again.")
    summary = os.environ.get("GITHUB_STEP_SUMMARY") if ci else None
    if summary:
        lines = ["## " + heading, ""]
        if errors:
            lines.extend("- " + item for item in errors[:40])
            lines += ["", "See CONTRIBUTING.md for fixes. Editing the description triggers a new check."]
        else:
            lines.append("Public files, syntax, workflow configuration and generated reader agree.")
        lines.extend("- " + item for item in warnings[:40])
        with open(summary, "a", encoding="utf-8") as fp:
            fp.write("\n".join(lines) + "\n")
    return int(bool(errors))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", nargs="?", choices=["local", "ci"], default="local")
    parser.add_argument("--staged", action="store_true", help="Inspect exactly the Git index")
    parser.add_argument("--base", help="Compare with this branch or commit. PR drafts default to main.")
    parser.add_argument("--title", help="Preview the PR title and description together")
    parser.add_argument("--body-file", type=Path)
    args = parser.parse_args()
    ci = args.mode == "ci"
    if bool(args.title is not None) != bool(args.body_file):
        parser.error("Pass both --title and --body-file.")
    if ci and (args.staged or args.body_file or args.base is not None):
        parser.error("CI checks only the GitHub event and candidate snapshot.")
    try:
        if ci:
            snapshot = trees.current_event()
        else:
            base = "HEAD"
            if args.body_file or args.base is not None:
                ref, base = trees.comparison("auto" if args.base is None else args.base)
                print(f"Checking changes since the common ancestor with {ref} ({base[:12]}).")
            snapshot = trees.local(args.staged, base=base)
        if args.body_file:
            snapshot.proposal = (args.title, args.body_file.read_text(encoding="utf-8"))
        errors, warnings = review(snapshot)
        return report(errors, warnings, ci)
    except (trees.Rejected, RuntimeError) as exc:
        return report([str(exc)], [], ci)
    except (OSError, ValueError, KeyError, subprocess.TimeoutExpired, RecursionError):
        return report(["Cannot read the checkout, a required tool or the expected event. "
                       "Check the trusted base, Git, Python, Node and YAML parser."], [], ci)


if __name__ == "__main__":
    sys.exit(main())
