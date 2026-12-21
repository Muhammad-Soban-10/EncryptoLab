# ELB2 package format

Version 2.0 defines a small binary envelope. EncryptoLab uses Web Crypto and the Python cryptography library for the underlying operations. ELB2 is project-specific.

| Byte offset | Length | Field |
| --- | --- | --- |
| 0 | 4 | ASCII ELB2 |
| 4 | 1 | 0 for file, 1 for message, 2 for private signing key |
| 5 | 16 | Random salt |
| 21 | 12 | Random AES-GCM nonce |
| 33 | Variable | Encrypted body |
| End minus 16 | 16 | Authentication tag |

The first 33 bytes are authenticated additional data. The password is UTF-8 encoded without normalization. The app uses PBKDF2-HMAC-SHA-256 with 600,000 iterations to derive 32 bytes. The authenticated body begins with a two-byte unsigned big-endian UTF-8 filename length, followed by the name and payload. Non-file records have a zero-length name. File names must be portable, nonempty and at most 1,024 UTF-8 bytes. The browser requests a download and the Python tool requires an explicit destination.

Text is UTF-8 from a browser text area and can undergo normal browser line-ending conversion. The displayed block starts with EL2. and continues with standard Base64. File vault preserves the original bytes exactly and is the appropriate choice when line endings matter.

The signing tool exports public keys as DER SubjectPublicKeyInfo and stores DER PKCS#8 private keys inside encrypted type-2 packages. The detached ECDSA signature uses P-256 with SHA-256 in raw 64-byte r || s form. The file name is not part of the signature. Fingerprints are SHA-256 over the exported public key bytes.

## References

- [MDN on AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
- [MDN on ECDSA encoding](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign)
- [OWASP on PBKDF2 iteration counts](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Python cryptography on AES-GCM](https://cryptography.io/en/latest/hazmat/primitives/aead/)
