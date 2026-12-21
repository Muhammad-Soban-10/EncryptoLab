"""Only generated test data crosses the Python / Node boundary."""
from pathlib import Path
import base64
import sys
import subprocess
import unittest
from cryptography.exceptions import InvalidTag

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import elab

PASSWORD = "Fixture only 🌊 2026"
DATA = bytes(range(256)) * 17 + b"\x00"
NAME = "رپورٹ.bin"


class Interop(unittest.TestCase):
    def test_exchange(self):
        fixture = elab.seal(DATA, PASSWORD, NAME)
        script = """
        const el = require('./app/core.js');
        const data = Buffer.from(require('fs').readFileSync(0,'utf8'),'base64');
        (async()=>{
          const original = await el.open(data,'Fixture only 🌊 2026');
          const output = await el.seal(original.data,'Fixture only 🌊 2026','file',original.name);
          process.stdout.write(Buffer.from(output).toString('base64'));
        })().catch(e=>{console.error(e);process.exitCode=1});
        """
        result = subprocess.check_output(['node', '-e', script], input=base64.b64encode(fixture), cwd=ROOT)
        returned = base64.b64decode(result, validate=True)
        self.assertNotEqual(fixture, returned)
        self.assertEqual(elab.restore(returned, PASSWORD), (NAME, DATA))

    def test_authentication(self):
        package = elab.seal(DATA, PASSWORD, NAME)
        with self.assertRaises(InvalidTag):
            elab.restore(package, "Another example password")
        with self.assertRaises(InvalidTag):
            elab.restore(package[:-1] + bytes([package[-1] ^ 1]), PASSWORD)

    def test_paths(self):
        for name in ["../outside", "a/b", "CON.txt", "trailing.", "", "a" * 1025]:
            with self.assertRaises(ValueError):
                elab.validate(name)


if __name__ == "__main__":
    unittest.main()
