"""Regression tests for trusted preflight logic. No external repository is used."""
from pathlib import Path
import contextlib
import io
import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
import course
import policy
import proposal
import quality
import trees
import verify_runtime
import render

TITLE = "fix(reader): keep position after closing a definition"
SUMMARY = "Keep the reading position so the previous sentence remains visible."
RESULT = "Closed the definition with Escape and checked the scroll position."
VISUAL = "Desktop 1360 and mobile 390 both retained the selected paragraph."


def body(visual=VISUAL, reviewed=True):
    return proposal.compose(SUMMARY, RESULT, visual, reviewed)


class ProposalChecks(unittest.TestCase):
    def test_english_and_chinese(self):
        for title in (TITLE, "docs: clarify backup restore", "fix(words): 拼写之后保留正确的练习进度"):
            self.assertEqual(proposal.validate(title, body(), ["portal/open.js"]), [])
        chinese = proposal.compose("修复查词之后的跳转", "按 Esc 关闭后回到原句", "桌面与手机都能回到原位置", True)
        self.assertEqual(proposal.validate(TITLE, chinese, ["app/glossary.js"]), [])

    def test_type_scope_and_placeholders(self):
        for title in ["update", "feat: TODO", "foo: vague", "fix(no spaces): invalid", "fix: " + "a"*97]:
            with self.subTest(title=title[:18]):
                self.assertTrue(proposal.validate(title, body(), []))
        template = (ROOT / quality.TEMPLATE).read_text()
        self.assertGreaterEqual(len(proposal.validate(TITLE, template, ["docs/open.js"])), 4)
        self.assertTrue(proposal.validate(TITLE, body().replace(RESULT, "<!-- todo -->"), []))

    def test_privacy_is_an_explicit_confirmation(self):
        self.assertTrue(proposal.validate(TITLE, body(reviewed=False), []))
        self.assertTrue(proposal.validate(TITLE, body().replace("## Privacy", "## Other"), []))

    def test_screens_are_conditional(self):
        self.assertFalse(proposal.validate("docs: clarify backups", body(""), ["README.md"]))
        self.assertTrue(proposal.validate(TITLE, body("N/A"), ["app/reader.css"]))
        self.assertTrue(proposal.validate(TITLE, body("Desktop passed"), ["portal/gate.css"]))
        self.assertFalse(proposal.validate(TITLE, body("N/A — internal variable rename"), ["docs/study.js"]))

    def test_headings_alone_are_not_visual_evidence(self):
        self.assertTrue(proposal.validate(TITLE, body("Desktop and mobile"), ["portal/gate.html"]))

    def test_viewport_sizes_require_an_observation(self):
        for sizes in ("Desktop 1360 + mobile 390", "Desktop 1360 plus phone 390",
                      "Desktop 1360x900 and iPad 820 × 1180",
                      "桌面 1360px 手机 390px"):
            self.assertTrue(proposal.validate(TITLE, body(sizes), ["portal/gate.html"]))
        self.assertFalse(proposal.validate(TITLE, body("1360px, 390px — 无横向滚动"), ["portal/gate.html"]))

    def test_only_viewport_width_counts(self):
        for sizes in ("Desktop 1360 × 900 retained focus.", "iPad 820 × 1180 retained focus."):
            self.assertTrue(proposal.validate(TITLE, body(sizes), ["app/reader.css"]))
        for sizes in ("1360x900 and 390x844 retained focus.", "在1360px和390px下界面都没有溢出"):
            self.assertFalse(proposal.validate(TITLE, body(sizes), ["app/reader.css"]))

    def test_repeated_placeholders_and_numeric_answers(self):
        for placeholder in ("TODO TODO", "TBD, TODO", "待补充", "123"):
            self.assertTrue(proposal.validate(TITLE, body().replace(SUMMARY, placeholder), []))
            self.assertTrue(proposal.validate(TITLE, body().replace(RESULT, placeholder), []))

    def test_code_samples_do_not_confirm_privacy(self):
        raw = body().replace("- [x]", "```md\n- [x]") + "```"
        self.assertTrue(proposal.validate(TITLE, raw, []))

    def test_breaking_changes_need_recovery_notes(self):
        title = "feat(storage)!: change the backup format"
        self.assertTrue(proposal.validate(title, body(), []))
        self.assertFalse(proposal.validate(title, body() + "\n## Migration\n\nExport before updating.\n", []))

    def test_markdown_and_line_endings(self):
        self.assertFalse(proposal.validate(TITLE, body().replace("\n", "\r\n"), []))
        self.assertTrue(proposal.validate(TITLE, body().replace("## Summary", "```md\n## Summary\n```"), []))
        self.assertTrue(proposal.validate(TITLE, body().replace(SUMMARY, "TBD"), []))


class PolicyChecks(unittest.TestCase):
    def test_optional_suites_use_only_published_assets(self):
        paths = {str(path.relative_to(ROOT / "docs")) for path in (ROOT / "docs").rglob("*")
                 if path.suffix in {".html", ".js", ".css", ".mjs"}}
        self.assertEqual(paths, set(course.STATIC))
        self.assertTrue(all((ROOT / "tests" / (name + ".py")).is_file() for name in course.SUITES))

    def test_private_course_command_is_local_only(self):
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}):
            with self.assertRaisesRegex(ValueError, "outside GitHub Actions"):
                course.verified_path("example.zip")

    def test_exports_are_ignored_before_staging(self):
        rules = (ROOT / ".gitignore").read_bytes()
        self.assertTrue(trees.ignores_exports(rules))
        self.assertFalse(trees.ignores_exports(None))
        self.assertFalse(trees.ignores_exports(rules + b"!BioAtlas-site.json\n"))
        self.assertFalse(trees.ignores_exports(b"*.zip\n*.html\n"))
        self.assertFalse(trees.ignores_exports(rules + b"!reports/BioAtlas-1.x-original.json\n"))

    def test_public_sources_do_not_match_their_own_guard(self):
        self.assertFalse(policy.text_issues("tools/policy.py", (ROOT / "tools/policy.py").read_bytes()))
        self.assertFalse(policy.check_html((ROOT / "docs/index.html").read_text()))

    def test_private_material_cannot_be_published(self):
        for name in ["private/data.json", "notes.pdf", "record.ba", "data/terms.json",
                     "course.lesson", "sample.term", "test.jsonl", "books/1.txt",
                     "BioAtlas-2.0.zip", "app/diagrams.js", ".env", "../outside.js", "docs/a.sqlite"]:
            self.assertTrue(policy.path_problem(name), name)
        for raw in [b"%PDF-test", b"PK\x03\x04", b"\x00binary", b"data:application/pdf;base64," + b"A"*33,
                    b'{"format":"bioatlas-' + b'backup","schema":1}\n']:
            self.assertTrue(policy.text_issues("notes.md", raw))
        self.assertFalse(policy.text_issues("notes.md", b"Only a public example.\n"))

    def test_clear_errors_do_not_echo_sensitive_text(self):
        marker = "EXAMPLE_PRIVATE_TEXT"
        issues = policy.text_issues("notes.md", b"data:application/pdf;base64," + marker.encode() + b"A"*60)
        buffer = io.StringIO()
        with contextlib.redirect_stdout(buffer):
            self.assertEqual(quality.report(issues, []), 1)
        self.assertNotIn(marker, buffer.getvalue())

    def test_file_format(self):
        for raw in [b"trailing \n", b"missing newline", b"windows\r\n", b"\xff", b"<<<<<<< branch\n"]:
            self.assertTrue(policy.text_issues("notes.md", raw))
        self.assertFalse(policy.text_issues("docs/.nojekyll", b""))

    def test_invalid_syntax(self):
        for name, raw in [("main.py", b"def (\n"), ("app/open.js", b"const a = ;\n"),
                          ("app/r.css", b"html { color: red;\n"), ("a.json", b'{"x":1,"x":2}\n'),
                          ("task.yml", b"name: [\n")]:
            self.assertTrue(policy.check_syntax(name, raw), name)

    def test_syntax_checks_do_not_evaluate_sources(self):
        self.assertFalse(policy.check_syntax("module.py", b"raise RuntimeError('syntax only')\n"))
        self.assertFalse(policy.check_syntax("module.js", b"throw Error('syntax only');\n"))

    def test_output_must_be_generated_and_complete(self):
        sample = trees.local().files
        self.assertFalse(policy.check_build(sample, set())[0])
        for name in ["docs/index.html", "docs/style.css", "docs/assets/pdf.mjs", "docs/extra.html",
                     "docs/archived.js", "docs/study.js", "docs/card-frame.html", "docs/base.css"]:
            modified = {**sample, name: b"stale\n"}
            self.assertTrue(policy.check_build(modified, {name})[0])
        del sample["portal/edition.json"]
        self.assertTrue(policy.check_build(sample, set())[0])

    def test_incomplete_layout_receives_a_repair_instruction(self):
        sample = trees.local().files
        sample["portal/gate.html"] = b"<p>Missing body</p>\n"
        errors, _ = policy.check_build(sample, {"portal/gate.html"})
        self.assertIn("portal/gate.html", errors[0])

    def test_workflow_consistency(self):
        current = (ROOT / quality.WORKFLOW).read_bytes()
        self.assertFalse(policy.workflow_issues(current))
        for original, substitute in [
            (b"contents: read", b"contents: write"),
            (b"opened, edited", b"opened"),
            (b"persist-credentials: false", b"persist-credentials: true"),
            (b"pull_request.base.sha", b"pull_request.head.sha"),
            (b"pull_request:", b"pull_request_target:"),
            (b"python3 -I -B tests/preview.py", b"echo complete"),
            (b"python3 -I -B tools/render.py --check", b"echo built"),
        ]:
            self.assertTrue(policy.workflow_issues(current.replace(original, substitute)))

    def test_runtime_workflow_runs_only_on_reviewed_main(self):
        current = (ROOT / quality.WORKFLOW).read_bytes()
        if b"tools/verify_runtime.py" in current:
            self.assertFalse(policy.workflow_issues(current, True))
            self.assertTrue(policy.workflow_issues(current.replace(b"== 'push'", b"== 'pull_request'"), True))
            self.assertTrue(policy.workflow_issues(current.replace(b"--require-hashes", b""), True))
            self.assertTrue(policy.workflow_issues(current.replace(b"LearnAltas.git", b"other.git"), True))
            self.assertTrue(policy.workflow_issues(current.replace(b"3.12", b"3.10"), True))
        else:
            self.assertTrue(policy.workflow_issues(current, True))

    def test_runtime_matches_clean_export_exactly(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp)
            for key in render.RUNTIME:
                asset = target / key
                asset.parent.mkdir(exist_ok=True, parents=True)
                asset.write_bytes((ROOT / "docs" / key).read_bytes())
            verify_runtime.compare(target)
            extra = target / "course.html"
            extra.write_text("unexpected", encoding="utf-8")
            with self.assertRaises(ValueError):
                verify_runtime.compare(target)
            extra.unlink()
            asset = target / "study.js"
            asset.write_bytes(b"!" + asset.read_bytes()[1:])
            with self.assertRaises(ValueError):
                verify_runtime.compare(target)
            asset.unlink()
            with self.assertRaises(ValueError):
                verify_runtime.compare(target)

    def test_review_requires_workflow(self):
        snapshot = trees.local()
        snapshot.files.pop(quality.WORKFLOW, None)
        with mock.patch.object(policy, "check_syntax", return_value=[]):
            issues, _ = quality.review(snapshot)
            self.assertIn("Restore the BioAtlas quality workflow.", issues)

    def test_bounds(self):
        with self.assertRaises(trees.Rejected):
            trees.limits([trees.MAX_SIZE + 1])
        with self.assertRaises(trees.Rejected):
            trees.check_oid("main")


class EventChecks(unittest.TestCase):
    def test_committed_reader_changes_count_in_local_pr_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp).resolve()

            def git(*args):
                return trees.git("-c", "user.name=Test", "-c", "user.email=fixture@example.invalid",
                                 *args, root=repo).decode().strip()

            git("init", "-q", "-b", "main")
            (repo / "portal").mkdir()
            css = repo / "portal/gate.css"
            css.write_text("body { color: black; }\n")
            git("add", "portal/gate.css")
            git("commit", "-qm", "base")
            base = git("rev-parse", "HEAD")
            self.assertEqual(trees.comparison(root=repo), ("refs/heads/main", base))
            git("update-ref", "refs/remotes/origin/main", base)
            git("switch", "-qc", "reader-fix")
            css.write_text("body { color: blue; }\n")
            git("commit", "-qam", "reader")
            (repo / "README.md").write_text("Explain the change.\n")
            git("add", "README.md")
            git("commit", "-qm", "documentation")
            self.assertEqual(trees.comparison(root=repo), ("refs/remotes/origin/main", base))
            self.assertEqual(trees.comparison("origin/main", repo)[1], base)
            self.assertEqual(trees.local(True, repo).changed, set())
            committed = trees.local(True, repo, base)
            self.assertEqual(committed.changed, {"README.md", "portal/gate.css"})
            self.assertTrue(proposal.validate(TITLE, body(""), committed.changed))
            self.assertFalse(proposal.validate(TITLE, body(), committed.changed))
            # Restore the original file in the index, then change only the working copy.
            git("restore", "--source", base, "--staged", "portal/gate.css")
            self.assertEqual(trees.local(True, repo, base).changed, {"README.md"})
            self.assertEqual(trees.local(False, repo, base).changed, committed.changed)
            for ref in ("missing", "--help", "bad..ref"):
                with self.assertRaises(trees.Rejected):
                    trees.comparison(ref, repo)

    def test_local_git_objects_simulate_pr_and_merge_queue(self):
        """Fetch a local synthetic merge as blobs and leave the checked-out base intact."""
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp) / "origin"
            runner = Path(tmp) / "runner"
            repo.mkdir()
            env = dict(os.environ, GIT_AUTHOR_NAME="Quality fixture", GIT_AUTHOR_EMAIL="fixture@example.invalid",
                       GIT_COMMITTER_NAME="Quality fixture", GIT_COMMITTER_EMAIL="fixture@example.invalid")

            def git(*args):
                result = subprocess.run(["git", "-c", "core.hooksPath=/dev/null", *args], cwd=repo,
                                        capture_output=True, check=True, text=True, env=env)
                return result.stdout.strip()

            git("init", "-q", "-b", "main")
            (repo / "README.md").write_text("base\n")
            git("add", "README.md")
            git("commit", "-qm", "baseline")
            base = git("rev-parse", "HEAD")
            git("clone", "--no-local", "-q", str(repo), str(runner))
            (repo / "README.md").write_text("proposed\n")
            (repo / "unused.py").write_text("raise RuntimeError('not executed')\n")
            git("add", "README.md", "unused.py")
            git("commit", "-qm", "example")
            head = git("rev-parse", "HEAD")
            merge = git("commit-tree", "HEAD^{tree}", "-p", base, "-p", head, "-m", "test merge")
            git("update-ref", "refs/pull/1/merge", merge)
            payload = {"pull_request": {"title": TITLE, "body": body(),
                                        "base": {"ref": "main", "sha": base}, "head": {"sha": head}}}
            snap = trees.ci("pull_request", payload, merge, root=runner)
            self.assertEqual(snap.files["README.md"], b"proposed\n")
            self.assertEqual(snap.changed, {"README.md", "unused.py"})
            self.assertEqual(snap.proposal, (TITLE, body()))
            self.assertFalse(proposal.validate(*snap.proposal, snap.changed))
            payload["pull_request"]["title"] = "update"
            bad = trees.ci("pull_request", payload, merge, root=runner)
            self.assertTrue(proposal.validate(*bad.proposal, bad.changed))
            self.assertEqual((runner / "README.md").read_bytes(), b"base\n")
            self.assertFalse((runner / "unused.py").exists())
            group = {"merge_group": {"base_sha": base, "head_sha": merge}}
            self.assertEqual(trees.ci("merge_group", group, merge, root=runner).files, snap.files)
            push = trees.ci("push", {"ref": "refs/heads/main"}, base, root=runner)
            self.assertEqual(push.files, {"README.md": b"base\n"})
            payload["pull_request"]["head"]["sha"] = base
            with self.assertRaises(trees.Rejected):
                trees.ci("pull_request", payload, merge, root=runner)

    def test_unsupported_event_fails(self):
        with mock.patch.object(trees, "git", return_value=b"a"*40):
            with self.assertRaises(trees.Rejected):
                trees.ci("other", {}, "a"*40)


if __name__ == "__main__":
    unittest.main()
