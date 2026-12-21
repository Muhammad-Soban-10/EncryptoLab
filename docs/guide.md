# EncryptoLab 2.0 user guide

[Project overview](../README.md) · [Security and privacy](../SECURITY.md) · [File format](Format.md)

Start with a disposable text file called **notes.txt**. Write a sentence and save it. This walkthrough uses the same document to check whether a restored file is identical and whether a signature still verifies after an edit.

## Open the app

On the [repository page](https://github.com/Muhammad-Soban-10/EncryptoLab), choose **Code → Download ZIP**, extract the archive and open **EncryptoLab.html** in Chrome or Edge. You can also choose **Download raw file** on the [HTML page](../EncryptoLab.html). Open the downloaded file locally. No Python installation or account is required.

## Encrypt and restore a document

1. Open **File vault → Encrypt** and choose **notes.txt**. Keep your original in a separate folder.
2. Choose **Generate**, save the password separately and tick the confirmation box. You can also enter and confirm your own unique password of at least 12 characters. There is no password recovery service.
3. Choose **Encrypt file**, then **Download .elab**. Download the result before switching tools.
4. Choose **Decrypt**, select the downloaded package, enter the saved password and choose **Decrypt file**. After **File authenticated** appears, choose **Download original**. Save the restored file separately.
5. Under **Checksums**, select the original, choose **SHA-256**, then **Calculate checksum**. Copy the digest. Select the restored file, paste the digest into **Expected checksum** and calculate again. Look for **Checksums match**.

![File vault with the controls for encrypting a document](images/workspace.png)

## Sign a file and check a signature

| Step | What to do | What to keep |
| --- | --- | --- |
| Create keys | In **Digital signatures → Create keys**, protect the private key with a password and choose **Create key pair**. | Download both keys. Keep the **.elkey** file and its password private. |
| Sign | In **Sign**, select the original file and private key, enter the password, then choose **Sign file**. | Choose **Download signature** to save the **.elsig** file. |
| Verify | In **Verify**, load the original file, the **.elpub** public key and the signature. Choose **Verify signature**. | Check for **Signature verified** and compare the key fingerprint with the signer over a separate trusted channel. |

Now edit a copy of the document and verify it with the same signature and public key. The expected result is **Invalid signature**. The document's contents changed after signing.

![Signature verification result with the public key fingerprint](images/signature.png)

## Other tools and common issues

- **Secure text** encrypts messages up to 256 KiB. Copy the entire block beginning with `EL2.` before switching modes. Share the password separately.
- **Cipher lab** demonstrates historical ciphers with sample text. Use the file or message tools for private material.
- **Authentication failed** can mean that the password is incorrect or the package changed. Confirm the password and try the original, unmodified package. Version 2.0 reads ELB2 files. Earlier formats need the application that created them.
- **File too large** means the file exceeds the 64 MiB limit. Use a smaller test file for this exercise.

Clearing the workspace discards unsaved results. Downloads and clipboard contents may remain on the device. Keep backups of originals and keys. This project has not had an independent security audit.
