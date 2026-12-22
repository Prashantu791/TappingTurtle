# Security Architecture — Tapping Turtle (HTML/CSS/JS + Java + MySQL)

## Frontend Safeguards
- **Zero XSS sinks:** No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval()`, `new Function()`, inline `style=`, or inline `onclick=` attributes. Dynamic data renders strictly via `createElement()` + `textContent`.
- **Strict CSP:** Blocks inline scripts, plugins (`object-src 'none'`), untrusted origins, and arbitrary form targets.
- **Anti-spam friction:** Hidden honeypot fields, minimum fill-time checks, and `sessionStorage` submission cooldowns.
- **Safe links:** External links use `rel="noopener noreferrer"`.

## Java Backend Safeguards
- **SQL Injection Prevention:** Every query in `Database.java` uses parameterized `PreparedStatement` placeholders (`?`). Zero string concatenation with user input.
- **Static Path Traversal Protection:** `StaticFileHandler.java` serves ONLY allow-listed paths (`index.html`, `admin.html`, `css/*`, `js/*`, `assets/*`), rejects `..`, null bytes, hidden files, and keeps `backend/`, `database/`, and `pom.xml` completely unreachable over HTTP.
- **Safe JSON Parsing:** `JsonUtil.java` is a strict, zero-reflection, depth-bounded parser with a 32 KB request body limit (no third-party deserialization gadget attack surface).
- **Strong Admin Auth:** Passwords hashed with `PBKDF2WithHmacSHA256` (210,000 iterations, random 16-byte salt) and compared in constant time via `MessageDigest.isEqual`. Session tokens are CSPRNG-generated, stored hashed (`SHA-256`) in MySQL `admin_sessions`, and delivered in `HttpOnly; SameSite=Strict` cookies (`Secure` when `TT_COOKIE_SECURE=true`).
- **Rate Limiting & DoS Hygiene:** Per-IP sliding-window throttling on lead submission, review submission, and admin login endpoints, plus a bounded `ThreadPoolExecutor`.
- **Security Headers:** Every response sets `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, and `Cache-Control: no-store` on API routes.
- **Review Moderation:** Public submissions default to `pending` and never appear on the live website until approved from `/admin.html`.

## Before Going Live on a Public Domain
1. Put the Java server behind **HTTPS** (Nginx / Caddy / Cloudflare reverse proxy) and enable `TT_COOKIE_SECURE=true` + `HSTS`.
2. Create a dedicated least-privilege MySQL user (`SELECT, INSERT, UPDATE, DELETE` on `tapping_turtle.*` only — never `root`).
3. Set strong random values for `DB_PASSWORD`, `TT_IP_SALT`, and `TT_ADMIN_PASSWORD` via environment variables.
4. Add **Cloudflare Turnstile** (or reCAPTCHA) verification if bot traffic increases.
5. Remove `allowPublicKeyRetrieval=true` and switch `DB_SSL_MODE=REQUIRED` when connecting to a managed TLS MySQL server.
