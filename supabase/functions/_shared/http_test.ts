import { equal, notEqual, throws } from "node:assert/strict";
import { clientIp } from "./client-ip.ts";
import { canonicalSupabaseBaseUrl, digest, HttpError, uuidPattern, verifyHmacHex } from "./http.ts";

function request(headers: HeadersInit = {}) {
  return new Request("https://example.test/submit-report", { headers });
}

function assertRejected(headers: HeadersInit) {
  throws(
    () => clientIp(request(headers)),
    (error) => error instanceof HttpError && error.status === 400 && error.code === "invalid_client_ip",
  );
}

Deno.test("client IP accepts one ingress address and normalizes IPv6", () => {
  equal(clientIp(request({ "CF-Connecting-IP": " 192.0.2.10 " })), "192.0.2.10");
  equal(clientIp(request({ "cf-connecting-ip": "2001:0DB8:0:0:0:0:0:0001" })), "2001:db8::1");
});

Deno.test("client IP fails closed when the ingress header is missing", () => {
  assertRejected({});
});

Deno.test("client IP rejects a multi-hop or combined ingress header", () => {
  assertRejected({ "cf-connecting-ip": "192.0.2.10, 198.51.100.12" });
  const headers = new Headers({ "cf-connecting-ip": "192.0.2.10" });
  headers.append("cf-connecting-ip", "198.51.100.12");
  assertRejected(headers);
});

Deno.test("client IP rejects malformed or scoped address values", () => {
  for (const value of ["", "unknown", "999.0.0.2", "192.0.2.10:443", "fe80::1%scope"]) {
    assertRejected({ "cf-connecting-ip": value });
  }
});

Deno.test("client IP ignores unrelated client-supplied forwarding headers", () => {
  const extras = {
    "x-forwarded-for": "203.0.113.44, 198.51.100.12",
    "x-real-ip": "203.0.113.44",
    "true-client-ip": "203.0.113.44",
  };
  equal(clientIp(request({ "cf-connecting-ip": "192.0.2.10", ...extras })), "192.0.2.10");
  assertRejected(extras);
});

Deno.test("the rate key digest depends on the key and contains no raw address", async () => {
  const address = "192.0.2.10";
  const hash = await digest(address, "unit-test-key");
  equal(/^[a-f0-9]{64}$/.test(hash), true);
  equal(await digest(address, "unit-test-key"), hash);
  notEqual(await digest(address, "another-test-key"), hash);
  notEqual(await digest(address), hash);
});

Deno.test("Supabase server URLs are canonical HTTPS origins without credentials or paths", () => {
  equal(
    canonicalSupabaseBaseUrl(" https://lhpshpcdoxcaxpmanosr.supabase.co/ "),
    "https://lhpshpcdoxcaxpmanosr.supabase.co",
  );
  for (
    const value of [
      "http://lhpshpcdoxcaxpmanosr.supabase.co",
      "https://user:password@lhpshpcdoxcaxpmanosr.supabase.co",
      "https://lhpshpcdoxcaxpmanosr.supabase.co/functions/v1",
      "https://lhpshpcdoxcaxpmanosr.supabase.co?redirect=elsewhere",
      "https://lhpshpcdoxcaxpmanosr.supabase.co#fragment",
      "not-a-url",
    ]
  ) {
    throws(() => canonicalSupabaseBaseUrl(value));
  }
});

Deno.test("UUID identifiers require an RFC version and variant", () => {
  for (
    const value of [
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
      "ABCDEFAB-CDEF-5ABC-9ABC-ABCDEFABCDEF",
    ]
  ) {
    equal(uuidPattern.test(value), true);
  }
  for (
    const value of [
      "00000000-0000-0000-0000-000000000000",
      "11111111-1111-0111-8111-111111111111",
      "11111111-1111-4111-7111-111111111111",
      "not-a-uuid",
    ]
  ) {
    equal(uuidPattern.test(value), false);
  }
});

Deno.test("deployment HMAC proofs verify only the exact signed claim", async () => {
  const value = "deployed\n22222222-2222-4222-8222-222222222222";
  const secret = "a-secure-test-secret-that-is-long-enough";
  const proof = await digest(value, secret);

  equal(await verifyHmacHex(value, secret, proof), true);
  equal(await verifyHmacHex(value.replace("deployed", "maintenance"), secret, proof), false);
  equal(await verifyHmacHex(value, "a-different-secret-that-is-long-enough", proof), false);
  equal(await verifyHmacHex(value, secret, proof.slice(0, -1)), false);
});
