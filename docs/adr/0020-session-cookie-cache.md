# Sessions are checked from a 5-minute signed cookie cache

Every signed-in request checked its session in D1, which takes two reads:
the session row, then the User. In production each D1 read is about
200 ms, so the session check alone was about 0.4 s on every request
(#255).

## Decision

**Turn on Better Auth's `cookieCache` with a 5-minute `maxAge`.** After a
database check, Better Auth sends a signed copy of the session and User in
the `session_data` cookie. Until it expires, `currentSession` reads that
cookie and skips D1. When it expires, the next request reads D1 again and
gets a fresh cookie.

`currentSession` now forwards the `Set-Cookie` headers `getSession`
returns. It used to drop them. That meant the cache cookie never reached
the browser, and neither did the rolling session's daily renewal.

## Consequences

- A session revoked somewhere else keeps working in a browser that holds
  a fresh cache cookie, for up to 5 minutes. This covers signing out on
  another device and deleting the account from another browser. Signing
  out or deleting the account clears the cache cookie in the browser
  where it happens.
- The cookie is signed with `BETTER_AUTH_SECRET`, so a client can read
  it but can't forge or change it.

## Considered Options

- **Keep checking D1 on every request.** This is the safest option and
  costs about 0.4 s on every call.
- **A longer `maxAge`.** Fewer D1 reads, but a longer window for a
  revoked session. 5 minutes is Better Auth's default.
