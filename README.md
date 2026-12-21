# EncryptoLab 2.0

**Local cryptography workspace** · [Muhammad Soban](https://github.com/Muhammad-Soban-10)

Protect a document, send encrypted text or verify a signed file. EncryptoLab runs from one HTML file in Chrome or Edge. The browser edition needs no installation, server, account or network connection.

[User guide](docs/guide.md) · [Single-file app](EncryptoLab.html) · [Five-page report](docs/EncryptoLab-Report.pdf) · [Mobile layout](docs/images/mobile.png) · [Technical notes](docs/Format.md)

![EncryptoLab file vault with password controls and local processing details](docs/images/workspace.png)

## First use

1. Download the project ZIP and extract it. Open **EncryptoLab.html** in Chrome or Edge. For a single-file copy, choose **Download raw file** on the HTML page in GitHub.
2. Use **File vault** with a test document. Choose a unique password or use **Generate** and store the result separately.
3. Select **Encrypt file**, then **Download .elab**. Keep your original.
4. Switch to **Decrypt** and restore the package. Use **Checksums** to compare the original and restored copies.

**Compatibility** · Version 2.0 uses the ELB2 format. Keep the original application for earlier encrypted files. If you lose a password or a signing key, EncryptoLab has no recovery service.

## Five tools

| Workspace | What it does |
| --- | --- |
| File vault | Authenticated encryption for files and images up to 64 MiB. The original filename is encrypted with the content. |
| Secure text | Protects up to 256 KiB of UTF-8 text in a copyable EL2. block. Supports Urdu and emoji. |
| Digital signatures | Creates an ECDSA P-256 key pair, protects the private key with a password and signs or verifies a file. |
| Checksums | Computes SHA-256, SHA-384 or SHA-512 and compares a trusted digest with the selected file. |
| Cipher lab | Demonstrates Caesar, Vigenère, ROT13 and Atbash with known settings. Use this area only for learning. |

## Signing a document

Keep the **.elkey** and its password private. Share the original document, **.elsig** signature and **.elpub** public key. The recipient should confirm the displayed public key fingerprint with you through an independent trusted channel.

![Verifying a detached signature and checking a public key fingerprint](docs/images/signature.png)

## Security boundaries

The file and message tools use Web Crypto for AES-256-GCM. Each package gets a new 16-byte salt and 12-byte nonce. PBKDF2-HMAC-SHA-256 derives the AES key with 600,000 iterations. Authentication covers the header and encrypted payload.

The app does not keep a history or send selected data to a server. Use a trusted, unmodified copy on a trusted device. Changing tools or clearing the workspace discards unsaved results. Downloads, clipboard contents and browser-managed data may remain. This release has not undergone an independent security audit.

[Security and privacy](SECURITY.md) · [SHA-256 checksums](SHA256SUMS) · [Build and test instructions](docs/Testing.md)

## Optional Python file tool

Use Python 3.13 with a virtual environment. The tool prompts for the password interactively and requires a new output path. It never reads a password from the command line.

```sh
python -m pip install -r requirements.txt
python tools/elab.py encrypt notes.txt notes.elab
python tools/elab.py decrypt notes.elab restored.txt
```

The Python adapter handles ELB2 files only. The other tools run in the dashboard.

## Project

EncryptoLab 2.0 is a new implementation by **Muhammad Soban**. It uses browser Web Crypto, Python's standard library and the Python cryptography package. No legacy project data or session logs are bundled.
