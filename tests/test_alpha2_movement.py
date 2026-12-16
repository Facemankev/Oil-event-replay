"""Verify the published historic movement summary against the captured public EIA data."""
from pathlib import Path
import subprocess
import sys
import unittest

class MovementEvidenceTest(unittest.TestCase):
    def test_evidence_reproduces(self):
        root = Path(__file__).resolve().parents[1]
        subprocess.run([sys.executable, str(root / "alpha2/generate_movement_evidence.py"), "--check"],
                       cwd=root, check=True)

if __name__ == "__main__":
    unittest.main()
