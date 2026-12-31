"""Update public assets from a local, reviewed Learn Atlas runtime build."""
import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import DOCS, ROOT, RUNTIME, fingerprint


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assets", type=Path, help="Output of the Learn Atlas runtime command")
    parser.add_argument("--commit", required=True, help="Reviewed Learn Atlas commit")
    parser.add_argument("--version", required=True, help="Framework version, e.g. 3.0.0")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.commit) or not re.fullmatch(r"3\.\d+\.\d+", args.version):
        parser.error("Supply a full commit SHA and a 3.x.y version.")
    root = args.assets.resolve()
    if root.is_relative_to(ROOT) or not root.is_dir():
        parser.error("Build the runtime in a new directory outside this checkout.")
    paths = list(root.rglob("*"))
    if (any(p.is_symlink() for p in paths) or
            {p.relative_to(root).as_posix() for p in paths if p.is_file()} != set(RUNTIME)):
        parser.error("Use the unmodified output of the runtime command.")
    lock = ROOT / "framework.lock.json"
    meta = json.loads(lock.read_bytes())
    files = {name: (root / name).read_bytes() for name in RUNTIME}
    for key, data in files.items():
        if (len(data) > 5 * 1024 * 1024 or not data or b"\0" in data or b'id="course-data"' in data
                or b"JVBERi0" in data or b"data:application/pdf" in data):
            parser.error("Unexpected runtime bytes, possible private edition.")
        data.decode("utf-8")
        if (DOCS / key).is_symlink() or not (DOCS / key).resolve().is_relative_to(DOCS):
            parser.error("Invalid target")
    meta.update(version=args.version, commit=args.commit,
                assets={name: fingerprint(data) for name, data in files.items()})
    for key, data in files.items():
        (DOCS / key).write_bytes(data)
    lock.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print("Review the lockfile and run tools/render.py before committing.")


if __name__ == "__main__":
    main()
