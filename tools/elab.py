"""Optional file-only adapter for the ELB2 browser format. Never overwrites output."""
import argparse
from getpass import getpass
from hashlib import pbkdf2_hmac
import os
from pathlib import Path
import re
import sys

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

LIMIT = 64 * 1024 * 1024
MAGIC = b"ELB2\x00"


def validate(name):
    raw = name.encode()
    if (not raw or len(raw) > 1024 or re.search(r'[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]', name)
            or name.endswith((" ", ".")) or re.match(r'^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)', name, re.I)):
        raise ValueError("Use a portable file name.")
    return raw


def cipher(password, salt):
    if len(password) < 12 or not password.strip() or len(password.encode()) > 1024:
        raise ValueError("Use at least 12 characters and at most 1,024 UTF-8 bytes.")
    key = pbkdf2_hmac("sha256", password.encode(), salt, 600_000, 32)
    return AESGCM(key)


def seal(data, password, name):
    if len(data) > LIMIT:
        raise ValueError("File exceeds 64 MiB.")
    filename = validate(name)
    salt, iv = os.urandom(16), os.urandom(12)
    header = MAGIC + salt + iv
    body = len(filename).to_bytes(2, "big") + filename + data
    return header + cipher(password, salt).encrypt(iv, body, header)


def restore(data, password):
    if len(data) < 51 or len(data) > LIMIT + 1075 or not data.startswith(MAGIC):
        raise ValueError("Expected an EncryptoLab 2.0 file package.")
    body = cipher(password, data[5:21]).decrypt(data[21:33], data[33:], data[:33])
    n = int.from_bytes(body[:2], "big")
    if n > 1024 or n + 2 > len(body) or len(body) - 2 - n > LIMIT:
        raise ValueError("Invalid file metadata.")
    name = body[2:n + 2].decode()
    validate(name)
    return name, body[n + 2:]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["encrypt", "decrypt"])
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path, help="An explicit new path, never taken from the package")
    args = parser.parse_args()
    if not sys.stdin.isatty():
        parser.error("Run from an interactive terminal for the password prompt.")
    try:
        if not args.source.is_file():
            raise ValueError("Select an existing file.")
        if args.destination.exists():
            raise ValueError("Destination already exists.")
        limit = LIMIT + (1075 if args.mode == "decrypt" else 0)
        with args.source.open("rb") as stream:
            data = stream.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Input exceeds the file limit.")
        password = getpass("Password: ")
        if args.mode == "encrypt":
            if password != getpass("Confirm password: "):
                raise ValueError("Passwords do not match.")
            result = seal(data, password, args.source.name)
        else:
            _, result = restore(data, password)
        fd = os.open(args.destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600)
        with os.fdopen(fd, "wb") as stream:
            stream.write(result)
        print("Saved", args.destination)
    except InvalidTag:
        parser.error("Authentication failed. Check the password and file integrity.")
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
