"""Check the released Learn Atlas runtime without reading a subject directory."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render


def compare(directory):
    root = Path(directory).resolve(strict=True)
    if not root.is_dir() or root.is_relative_to(render.ROOT):
        raise ValueError("Use a separate runtime directory outside the BioAtlas checkout.")
    paths = list(root.rglob("*"))
    if (any(p.is_symlink() for p in paths) or
            {p.relative_to(root).as_posix() for p in paths if p.is_file()} != set(render.RUNTIME)):
        raise ValueError("Unexpected runtime layout. Use the original runtime-only export.")
    pinned = dict(render.pinned(render.local_bytes))
    for name in render.RUNTIME:
        artifact = root / name
        if artifact.stat().st_size != len(pinned[name]) or artifact.read_bytes() != pinned[name]:
            raise ValueError(f"Runtime mismatch in {name}. Rebuild from the reviewed revision.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("assets", nargs="?", type=Path, help="Fresh Learn Atlas runtime export")
    group.add_argument("--revision", action="store_true", help="Print the validated commit only")
    args = parser.parse_args()
    try:
        if args.revision:
            list(render.pinned(render.local_bytes))
            print(json.loads(render.local_bytes("framework.lock.json"))["commit"])
        else:
            compare(args.assets)
            print(f"All {len(render.RUNTIME)} shared assets match the reviewed runtime.")
    except (ValueError, OSError, TypeError, KeyError):
        parser.error("Verify the lock, checkout revision and unmodified Learn Atlas runtime export.")


if __name__ == "__main__":
    main()
