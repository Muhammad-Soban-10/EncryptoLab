# Rebuild and verify

Start at the repository root with Python 3.13 and Node.js 24. Only the tests and optional adapter need additional dependencies.

```sh
python tools/build.py
git diff --exit-code -- EncryptoLab.html
node --test tests/core.cjs
python -m pip install -r requirements.txt
python tests/interop.py -v
npm install --no-save --package-lock=false playwright@1.58.2
node tests/browser.cjs
```

The browser suite uses installed Chrome by default. Select Edge in PowerShell with `$env:BROWSER_CHANNEL = "msedge"`. To collect screenshots, set `SHOTS` to an existing output directory. Tests generate disposable content and keys locally.

- Eight core tests verify Unicode data, empty files, random parameters, rejected changes, file limits, portable filenames, ECDSA interoperability, digest comparisons and educational examples.
- Three Python checks exercise a Python to Web Crypto to Python exchange, rejection of changed packages and path validation.
- Browser tests open the packaged HTML, save and restore bytes, verify keys after re-import, detect changed files, compare hashes, exercise the learning interface and check five tools at six widths. External page requests fail the test.

After changing the interface, regenerate the standalone HTML, update screenshots and refresh the report and SHA256SUMS. The GitHub workflow checks the build, release checksums, unit tests, Python interoperability and the browser flow. A matching checksum verifies consistency with a trusted manifest only.
