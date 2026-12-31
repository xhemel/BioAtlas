"""Static policy for a bounded snapshot of the public reader."""
import ast
import base64
from html.parser import HTMLParser
import json
from pathlib import PurePosixPath
import re
import shutil
import subprocess

from render import outputs

PRIVATE_ROOTS = {
    "content", "library", "data", "figures", "private", "course", "release", "dist",
    "evidence", "lessons", "vocabulary", "questions", "books", "sources", "originals", ".openai", ".wrangler", ".ssh", ".aws", "node_modules", "__pycache__",
}
BLOCKED_NAMES = {"app/diagrams.js", "prototype.html", "bioatlas.html", "bioatlas-home.html"}
ALLOWED = {".py", ".js", ".mjs", ".css", ".html", ".md", ".json", ".yml", ".yaml",
           ".license", ".txt", ".toml", ".ini"}
SPECIAL = {"LICENSE", "docs/.nojekyll", ".gitignore", ".gitattributes", ".editorconfig"}
VENDOR = {"vendor/" + name for name in ("pdf.mjs", "worker.mjs", "pdfjs.LICENSE")}
VENDOR |= {name.replace("vendor/", "docs/assets/") for name in VENDOR}
FILE_NAME = re.compile(r"[\w@.+/-]{1,220}")
SENSITIVE = re.compile(
    r"(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{32,}|"
    r"github_pat_[A-Za-z0-9_]{35,}|<meta name=\"bioatlas-card\" content=\"[^\"]{40,}\"|"
    r"(?:^|\s)BioAtlasDevice=[^;\s]{12,}|JVBERi0[A-Za-z0-9+/]{32,}|"
    r'"format"\s*:\s*"(?:bioatlas-backup|bioatlas\.progress\.v2)"\s*,\s*"(?:schema|rev)"|'
    r'data:application/pdf;base64,[A-Za-z0-9+/]{32,}|<script type="application/octet-stream" id="bin-[^"]{1,30}">[A-Za-z0-9+/]{40,})'
)
GENERATED = "Regenerate the public reader with python3 -I -B tools/render.py."


def path_problem(path):
    p = PurePosixPath(path)
    if (not FILE_NAME.fullmatch(path) or path.startswith(("/", "-")) or ".." in p.parts
            or p.as_posix() != path):
        return "Use a simple repository-relative name."
    if (any(part.lower() in PRIVATE_ROOTS or part.lower().startswith(".env") for part in p.parts)
            or path.lower() in BLOCKED_NAMES
            or (p.name.lower().startswith("bioatlas") and p.suffix.lower() in {".html", ".json"})
            or (path not in SPECIAL and p.suffix.lower() not in ALLOWED)):
        return "Remove private inputs, binary artifacts or unsupported file types from the public reader."
    return None


def text_issues(path, blob):
    problem = path_problem(path)
    if problem:
        return [problem]
    if not blob and path != "docs/.nojekyll":
        return ["Empty source file. Remove it or add its contents."]
    if b"\0" in blob or blob.startswith((b"%PDF-", b"PK\x03\x04")):
        return ["Binary or archive content is not allowed."]
    try:
        text = blob.decode("utf-8")
    except UnicodeError:
        return ["Save this file as UTF-8 text."]
    if SENSITIVE.search(text):
        return ["Remove possible private material, exported records or credentials. No excerpt is logged."]
    if path in VENDOR:
        return []
    errors = []
    if text and ("\r" in text or not text.endswith("\n") or text.endswith("\n\n")):
        errors.append("Use LF line endings and exactly one final newline.")
    if re.search(r"[ \t]+$", text, re.M):
        errors.append("Remove trailing whitespace.")
    if re.search(r"^(?:<{7} .*|={7}|>{7} .*)$", text, re.M):
        errors.append("Remove unresolved merge markers.")
    if text.startswith("\ufeff"):
        errors.append("Save UTF-8 without a byte-order mark.")
    return errors


def edition_ok(meta, legacy=False):
    keys = {"version", "html", "zip"}
    if legacy:
        keys.add("diagramCsp")
    if not isinstance(meta, dict) or set(meta) != keys:
        return False
    if not re.fullmatch("2[.]0" if legacy else r"3[.]\d+(?:[.]\d+)?", str(meta["version"])):
        return False
    for name in ("html", "zip"):
        value = meta[name]
        if not isinstance(value, dict) or set(value) != {"bytes", "sha256"}:
            return False
        if type(value["bytes"]) is not int or not 0 < value["bytes"] <= 100_000_000:
            return False
        if not re.fullmatch(r"[0-9a-f]{64}", str(value["sha256"])):
            return False
    if not legacy:
        return True
    token = meta["diagramCsp"]
    return bool(isinstance(token, str) and re.fullmatch(r"sha256-[a-zA-Z0-9+/]{43}=", token)
                and len(base64.b64decode(token[7:], validate=True)) == 32)


def check_build(files, changed):
    issues, warnings = [], []
    try:
        if (not edition_ok(json.loads(files["portal/edition.json"]))
                or not edition_ok(json.loads(files["portal/legacy.json"]), legacy=True)):
            return ["Invalid edition fingerprint or diagram integrity policy."], []
        expected = {"docs/" + n: data for n, data in outputs(files.__getitem__)}
    except (KeyError, ValueError, TypeError, UnicodeError, RecursionError, IndexError):
        return ["Check portal/gate.html, framework.lock.json and the published assets. Verify "
                "the source list in tools/render.py and rebuild the reader."], []
    actual = {n for n in files if n.startswith("docs/")}
    if actual - set(expected):
        issues.append("Unexpected public file under docs/. Keep only generated reader assets there.")
    for name, data in expected.items():
        if files.get(name) != data:
            issues.append(f"{name} is stale or missing. {GENERATED}")
    if "framework.lock.json" in changed:
        warnings.append("Confirm the reviewed Learn Atlas commit, compatibility script digests and runtime changes.")
    if "tools/render.py" in changed:
        warnings.append("The renderer changed. A maintainer should review the generator and output together.")
    return issues, warnings


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts, self.styles, self.ids = [], [], set()
        self.duplicate = False
        self.template_depth = 0
        self.csp = ""

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            self.scripts.append(attrs.get("src", ""))
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.styles.append(attrs.get("href", ""))
        if tag == "meta" and attrs.get("http-equiv", "").lower() == "content-security-policy":
            self.csp = attrs.get("content", "")
        if attrs.get("id") and not self.template_depth:
            self.duplicate |= attrs["id"] in self.ids
            self.ids.add(attrs["id"])
        if tag == "template":
            self.template_depth += 1

    def handle_endtag(self, tag):
        if tag == "template":
            self.template_depth -= 1


def check_html(html):
    page = Page()
    page.feed(html)
    page.close()
    checks = []
    if page.duplicate or page.template_depth or not {"filePicker", "pickCourse", "infoButton"} <= page.ids:
        checks.append("Check the course picker, unique IDs and template boundaries.")
    if page.scripts != ["preview.js", "open.js"] or page.styles != ["base.css", "style.css"]:
        checks.append("The entry page needs the reviewed script and stylesheet list.")
    directives = {p.split()[0]: p.split()[1:] for p in page.csp.split(";") if p.split()}
    if (directives.get("frame-src") != ["'self'"] or directives.get("default-src") != ["'none'"] or directives.get("connect-src") != ["'self'"]
            or directives.get("base-uri") != ["'none'"] or directives.get("form-action") != ["'none'"]
            or not re.fullmatch(r"'self' 'sha256-[a-zA-Z0-9+/]{43}='",
                                " ".join(directives.get("script-src", [])))):
        checks.append("Keep the local reader's origin restrictions and inline diagram pin.")
    return checks


def unique_json(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Repeated mapping key")
        result[key] = value
    return result


def parse_yaml(raw):
    # Prefer PyYAML. The Ubuntu runner also ships Ruby and Psych.
    try:
        import yaml
    except ImportError:
        if not shutil.which("ruby"):
            raise RuntimeError("Install PyYAML or Ruby to validate YAML.")
        parser = 'require "yaml";require "json"; print JSON.generate(YAML.safe_load(STDIN.read, aliases:false))'
        output = subprocess.run(["ruby", "-e", parser], input=raw, capture_output=True, timeout=8)
        if output.returncode:
            raise ValueError
        return json.loads(output.stdout)

    class UniqueLoader(yaml.SafeLoader):
        def construct_mapping(self, node, deep=False):
            return unique_json(self.construct_pairs(node, deep=deep))

    try:
        if any(isinstance(token, (yaml.tokens.AnchorToken, yaml.tokens.AliasToken))
               for token in yaml.scan(raw)):
            raise ValueError
        return yaml.load(raw, Loader=UniqueLoader)
    except yaml.YAMLError:
        raise ValueError from None


def check_syntax(path, raw):
    suffix = PurePosixPath(path).suffix
    try:
        if suffix == ".py":
            ast.parse(raw.decode("utf-8"), filename="<proposal>")
        if suffix in {".mjs", ".js"}:
            mode = "module" if suffix == ".mjs" else "commonjs"
            result = subprocess.run(["node", "--check", "--input-type=" + mode],
                                    input=raw, capture_output=True, timeout=12)
            if result.returncode:
                return ["JavaScript parsing failed. Use node --check locally for the location."]
        if suffix == ".json":
            json.loads(raw, object_pairs_hook=unique_json)
        if suffix in {".yml", ".yaml"}:
            if len(raw) > 128 * 1024 or not isinstance(parse_yaml(raw), dict):
                return ["Expected a small YAML mapping without aliases."]
        if path == "docs/index.html":
            return check_html(raw.decode())
        if suffix == ".css":
            css = re.sub(r"/\*.*?\*/", "", raw.decode(), flags=re.S)
            css = re.sub(r"""(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')""", "", css)
            if css.count("{") != css.count("}") or css.count("/*"):
                return ["Unclosed CSS rule or comment."]
    except (SyntaxError, ValueError, UnicodeError, RecursionError, TypeError, AssertionError):
        return ["Invalid syntax or repeated mapping key."]
    except subprocess.TimeoutExpired:
        return ["Syntax check timed out."]
    return []


REBUILD = """revision=$(python -I -B tools/verify_runtime.py --revision)
trusted=$(mktemp -d)
git init --quiet "$trusted/framework"
git -C "$trusted/framework" fetch --no-tags --depth=1 https://github.com/xhemel/LearnAltas.git "$revision"
git -C "$trusted/framework" checkout --detach --quiet "$revision"
python -m pip install --only-binary=:all: --require-hashes -r "$trusted/framework/requirements.lock"
python -I -B "$trusted/framework/lesson" runtime -o "$trusted/runtime"
python -I -B tools/verify_runtime.py "$trusted/runtime"
""".splitlines()


def workflow_issues(raw, require_rebuild=False):
    """Protect the expected trigger set and the base-only review contract."""
    required = {"opened", "edited", "synchronize", "reopened", "ready_for_review", "converted_to_draft"}
    trusted = "${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha || github.sha }}"
    try:
        spec = parse_yaml(raw)
        events = spec["on"]
        pr = events["pull_request"]
        if (set(events) != {"pull_request", "merge_group", "push"} or
                set(pr) != {"branches", "types"} or pr["branches"] != ["main"] or
                not required.issubset(pr["types"]) or events["push"] != {"branches": ["main"]} or
                events["merge_group"] != {"types": ["checks_requested"]}):
            return ["Keep the complete PR trigger list, merge group and main checks without path filters."]
        if spec["permissions"] != {"contents": "read"} or set(spec["jobs"]) != {"quality"}:
            return ["The quality workflow needs one read-only job."]
        job = spec["jobs"]["quality"]
        steps = job["steps"]
        checkout = steps[0]
        config = checkout["with"]
        if (job["name"] != "BioAtlas quality" or "permissions" in job or "if" in job
                or not re.fullmatch(r"actions/checkout@[0-9a-f]{40}", checkout["uses"])
                or config.get("ref") != trusted or config.get("persist-credentials") is not False
                or config.get("submodules") is not False or any("uses" in s for s in steps[1:4])):
            return ["Pin checkout to a full SHA, select the trusted base and disable persistent credentials."]
        browser = ["python3 -I -B tools/render.py --check", "python3 -I -B tests/preview.py"]
        main_only = "github.event_name == 'push' && github.ref == 'refs/heads/main'"
        if require_rebuild and len(steps) == 4:
            return ["Keep the trusted runtime reproduction step."]
        if len(steps) == 6:
            build, verify = steps[4:]
            if (set(build) != {"name", "uses", "if", "with"} or set(verify) != {"name", "if", "run"}
                    or build["if"] != main_only or verify["if"] != main_only
                    or build["uses"] != "actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0"
                    or build["with"] != {"python-version": "3.12"}
                    or verify["run"].strip().splitlines() != REBUILD):
                return ["Reproduce only the locked Learn Atlas revision, on trusted main."]
        if (len(steps) not in (4, 6) or steps[1].get("run") != "python3 -I -B tools/quality.py ci"
                or steps[2].get("run") != "python3 -I -B tests/test_quality.py -v"
                or any("if" in s for s in steps[:3])
                or steps[3].get("run", "").strip().splitlines() != browser
                or steps[3].get("if") != main_only
                or any("continue-on-error" in s for s in [job, *steps])):
            return ["Keep the PR validator mandatory. Rebuild and test the preview only on trusted main."]
    except (KeyError, TypeError, ValueError, AttributeError, IndexError, RecursionError):
        return ["The quality workflow structure is invalid."]
    return []
