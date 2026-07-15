# Security Policy

## Credentials

Keep access tokens and workspace identifiers in environment variables. The
repository ignores `.env` files and includes only placeholder values in
`.env.example`.

If a token is accidentally committed, revoke it in OnlySocial immediately,
replace it, and remove it from Git history before publishing the repository.

## Reporting A Vulnerability

Please report security issues privately to the repository owner instead of
opening a public issue containing credentials or exploit details.
