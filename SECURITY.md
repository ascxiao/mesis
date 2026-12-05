# Security

Please don't report security problems in a public issue. Use **Report a vulnerability** on the repository's Security tab, which sends a private report to the maintainers.

Things worth reporting include: a design file (`.mockup`) that can run code or read files when opened, a way for a web page to reach the PDF printer in `server.mjs` or read files through it, or a way out of the static file paths the server allows.

The browser version is meant to run on your own computer or a trusted network. Its port is bound to `127.0.0.1` by default; it has no accounts or logins, so don't expose it to the internet without putting authentication in front of it.
