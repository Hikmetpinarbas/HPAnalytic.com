import hashlib
import io
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESTORE = ROOT / "scripts/release/restore-pages.py"
SHA = "a" * 40


def digest(data):
    return hashlib.sha256(data).hexdigest()


class PagesRestoreTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.bundle = self.root / "artifact"
        self.bundle.mkdir()
        self.destination = self.root / "restored"
        self.content = b"Published content with https://doi.org/10.0000/example\n"
        (self.bundle / "SOURCE_COMMIT").write_text(SHA + "\n")
        (self.bundle / "pages.SHA256SUMS").write_text(
            digest(self.content) + "  ./index.html\n"
        )
        self.archive()

    def archive(self, extra=None):
        with tarfile.open(self.bundle / "pages.tar", "w") as archive:
            index = tarfile.TarInfo("./index.html")
            index.size = len(self.content)
            archive.addfile(index, io.BytesIO(self.content))
            if extra:
                archive.addfile(extra)
        checksums = "".join(
            f"{digest((self.bundle / name).read_bytes())}  {name}\n"
            for name in ("pages.tar", "pages.SHA256SUMS", "SOURCE_COMMIT")
        ).encode()
        (self.bundle / "SHA256SUMS").write_bytes(checksums)
        self.receipt = digest(checksums)

    def run_restore(self, receipt=None, commit=SHA):
        return subprocess.run(
            ["python3", str(RESTORE), str(self.bundle), receipt or self.receipt,
             commit, str(self.destination)],
            capture_output=True, text=True, check=False,
        )

    def test_restore_verifies_and_retains_exact_bytes(self):
        result = self.run_restore()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.destination / "index.html").read_bytes(), self.content)
        self.assertNotEqual(self.run_restore().returncode, 0)

    def test_wrong_receipt_and_wrong_deployed_commit_are_blocked(self):
        self.assertIn("ROLLBACK_RECEIPT_HASH_MISMATCH", self.run_restore("b" * 64).stderr)
        self.assertIn("ROLLBACK_SOURCE_COMMIT_MISMATCH", self.run_restore(commit="b" * 40).stderr)
        self.assertFalse(self.destination.exists())

    def test_missing_and_tampered_artifact_are_blocked(self):
        archive = self.bundle / "pages.tar"
        archive.unlink()
        self.assertIn("ROLLBACK_ARTIFACT_FILE_REQUIRED", self.run_restore().stderr)
        archive.write_bytes(b"changed")
        self.assertIn("ROLLBACK_ARTIFACT_HASH_MISMATCH", self.run_restore().stderr)
        self.assertFalse(self.destination.exists())

    def test_even_pinned_archive_rejects_extra_files_and_traversal(self):
        self.archive(tarfile.TarInfo("extra.html"))
        self.assertIn("UNAPPROVED_FILE", self.run_restore().stderr)
        self.archive(tarfile.TarInfo("../escape"))
        self.assertIn("ROLLBACK_UNSAFE_ARCHIVE", self.run_restore().stderr)
        self.assertFalse(self.destination.exists())


if __name__ == "__main__":
    unittest.main()
