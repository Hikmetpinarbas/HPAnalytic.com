"""Prepare a verified Pages rollback artifact in a fresh destination."""

import argparse
import hashlib
import re
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

ARTIFACT_FILES = ("pages.tar", "pages.SHA256SUMS", "SOURCE_COMMIT")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def restore(bundle, receipt_digest, source_commit, destination):
    if not re.fullmatch(r"[a-f0-9]{64}", receipt_digest):
        raise ValueError("ROLLBACK_RECEIPT_SHA256_REQUIRED")
    if not re.fullmatch(r"[a-f0-9]{40}", source_commit):
        raise ValueError("ROLLBACK_SOURCE_COMMIT_REQUIRED")
    for name in (*ARTIFACT_FILES, "SHA256SUMS"):
        path = bundle / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"ROLLBACK_ARTIFACT_FILE_REQUIRED: {name}")
    receipt = bundle / "SHA256SUMS"
    if digest(receipt) != receipt_digest:
        raise ValueError("ROLLBACK_RECEIPT_HASH_MISMATCH")
    expected = "".join(f"{digest(bundle / name)}  {name}\n" for name in ARTIFACT_FILES)
    if receipt.read_text(encoding="ascii") != expected:
        raise ValueError("ROLLBACK_ARTIFACT_HASH_MISMATCH")
    if (bundle / "SOURCE_COMMIT").read_text(encoding="ascii").strip() != source_commit:
        raise ValueError("ROLLBACK_SOURCE_COMMIT_MISMATCH")

    verifier = Path(__file__).with_name("verify-files.mjs")
    with TemporaryDirectory(prefix="hpa-pages-rollback-") as directory:
        with tarfile.open(bundle / "pages.tar", "r:") as archive:
            members = archive.getmembers()
            seen = set()
            for member in members:
                name = Path(member.name)
                if (name.is_absolute() or ".." in name.parts or
                        not (member.isfile() or member.isdir()) or name in seen):
                    raise ValueError("ROLLBACK_UNSAFE_ARCHIVE")
                seen.add(name)
            archive.extractall(directory, members=members, filter="data")

        subprocess.run(
            ["node", str(verifier), str(bundle / "pages.SHA256SUMS"),
             directory, str(destination)],
            check=True,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle", type=Path)
    parser.add_argument("receipt_sha256")
    parser.add_argument("source_commit")
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        restore(args.bundle, args.receipt_sha256, args.source_commit, args.destination)
    except (ValueError, OSError, tarfile.TarError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"ROLLBACK_BLOCKED: {error}\n")
