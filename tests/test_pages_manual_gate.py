import unittest
from pathlib import Path

WORKFLOW=Path(__file__).resolve().parents[1]/".github/workflows/deploy.yml"

class PagesPublicationGateTest(unittest.TestCase):
    def test_no_push_auto_deploy(self):
        s=WORKFLOW.read_text()
        header=s.split("\npermissions:",1)[0]
        self.assertNotIn("  push:", header, "main push must not trigger pages deployment")
    def test_manual_release_requires_explicit_false_default(self):
        s=WORKFLOW.read_text()
        self.assertIn("workflow_dispatch:",s)
        self.assertIn("release_approved:",s)
        self.assertIn("default: false",s)
        self.assertIn("type: boolean",s)
    def test_build_and_deploy_guarded_by_manual_approval(self):
        s=WORKFLOW.read_text()
        self.assertGreaterEqual(s.count("github.ref == 'refs/heads/main'"),2)
        self.assertGreaterEqual(s.count("inputs.release_approved == true"),2)
        self.assertIn("node scripts/release-security-gate.mjs dist",s)

    def test_allowlist_runs_before_artifact_upload(self):
        s = WORKFLOW.read_text()
        verify = s.index("node scripts/release/verify-files.mjs release/pages.SHA256SUMS dist")
        self.assertLess(verify, s.index("actions/upload-pages-artifact@v3"))
        self.assertLess(verify, s.index("actions/upload-artifact@v4"))
        self.assertIn("path: ./dist", s)

    def test_rollback_verifies_deployment_and_restores_before_upload(self):
        s = WORKFLOW.read_text()
        origin = s.index("bash scripts/release/check-pages-origin.sh")
        download = s.index("actions/download-artifact@v4")
        restore = s.index("python3 scripts/release/restore-pages.py")
        upload = s.index("actions/upload-pages-artifact@v3")
        self.assertLess(origin, download)
        self.assertLess(download, restore)
        self.assertLess(restore, upload)
        self.assertIn("needs: build", s)

    def test_immutable_dependencies_and_least_privilege(self):
        s=WORKFLOW.read_text()
        self.assertIn("npm ci --no-audit --no-fund",s)
        self.assertNotIn("npm install",s)
        self.assertIn("  deploy:\n    permissions:\n      pages: write\n      id-token: write",s)
        self.assertIn("permissions:\n  contents: read",s)

if __name__=="__main__":unittest.main()
