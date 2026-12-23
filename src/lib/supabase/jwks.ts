import type { JWK } from '@supabase/supabase-js'

/*
 * The project's PUBLIC JWT signing key (the same JSON served at
 * <SUPABASE_URL>/auth/v1/.well-known/jwks.json — safe to commit, it can only verify tokens).
 *
 * Handing it to getClaims() means checking who is signed in needs no network at all. Without
 * it, every new server instance, every dev-server reload and every 10 minutes the server has
 * to download it first, and when that download fails (slow or flaky connection) the user
 * looked signed out and was sent to /login with a perfectly valid session.
 *
 * If the key is ever rotated, tokens signed with the new key carry a kid that is not in this
 * list, and supabase-js falls back to downloading the key set as before — nothing breaks, it
 * is just one request slower until this file is refreshed (`curl` the URL above).
 */
export const SUPABASE_JWKS: { keys: JWK[] } = {
  "keys": [
    {
      "alg": "ES256",
      "crv": "P-256",
      "ext": true,
      "key_ops": [
        "verify"
      ],
      "kid": "d36ced03-51eb-4adb-9145-e417d8d4972d",
      "kty": "EC",
      "use": "sig",
      "x": "_HTMzRAfTCPTLMFgr1TqCwfgJLWLqS3cQazQg84CvWI",
      "y": "oYRccAt3tFQmnwbzxLoPHHAXVGZIWEZdFAG6KBvGag0"
    }
  ]
}
