# Security and privacy

## What the app protects

File vault and Secure text protect the content of exported packages with a password. The original filename is inside the authenticated ciphertext. Type and approximate size remain visible. Signing protects a different property. Verification checks the exact file bytes against a public key and signature, while the file itself stays readable.

## Working safely

- Obtain the app from a trusted source. Compare checksums with a trusted copy of the manifest.
- Use a unique password for each purpose. The 12-character minimum is an input requirement, not a guarantee of strength. Keep the generated password in a password manager.
- Send passwords separately. Verify public key fingerprints independently. A public key supplied with a document is not proof of identity.
- Keep original files until you have restored a test copy. Open decrypted files only if you trust their origin.
- Remember that the browser and operating system control downloads, clipboard contents, autofill and memory. Clear removes the app's current controls and results. It cannot guarantee secure erasure.
- Earlier project formats require their original application. This edition has no password recovery feature, key escrow or remote storage.

## Reporting

Report unexpected behavior privately to Muhammad Soban. Include the version, operating system, browser and a minimal synthetic example. Do not share passwords, private keys, private documents or real encrypted content. The software has not received an independent security audit.
