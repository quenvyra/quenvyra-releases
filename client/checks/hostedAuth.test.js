import test from "node:test";
import assert from "node:assert/strict";

import {
  authorizeAdminSession, createHostedAuth, currentAccessToken, observeHostedSession,
} from "../src/hostedAuth.js";

test("hosted auth requires a project HTTPS origin and a publishable key", () => {
  const expected = {};
  const client = createHostedAuth("https://project.supabase.co/", "sb_publishable_test", (url, key) => {
    assert.equal(url, "https://project.supabase.co");
    assert.equal(key, "sb_publishable_test");
    return expected;
  });
  assert.equal(client, expected);
  for (const url of ["", "http://project.example", "https://user:pass@project.example", "https://project.example/path"]) {
    assert.throws(() => createHostedAuth(url, "sb_publishable_test"), /HTTPS Supabase project URL/);
  }
  assert.throws(() => createHostedAuth("https://project.example", ""), /publishable key/);
  assert.throws(() => createHostedAuth("https://project.example", "sb_secret_test"), /publishable key/);
  const jwt = (role) => `header.${btoa(JSON.stringify({ role }))}.signature`;
  assert.equal(createHostedAuth("https://project.example", jwt("anon"), () => expected), expected);
  assert.throws(() => createHostedAuth("https://project.example", jwt("service_role")), /publishable key/);
});

test("admin tokens are retrieved from the current session and fail closed", async () => {
  let token = "first";
  const client = { auth: { getSession: async () => ({ data: { session: token && { access_token: token } }, error: null }) } };
  assert.equal(await currentAccessToken(client), "first");
  token = "refreshed";
  assert.equal(await currentAccessToken(client), "refreshed");
  token = null;
  await assert.rejects(currentAccessToken(client), /session is unavailable/);
  client.auth.getSession = async () => ({ data: { session: null }, error: new Error("refresh failed") });
  await assert.rejects(currentAccessToken(client), /session is unavailable/);
});

test("hosted sessions require API membership and do not send tokens to insecure remote URLs", async () => {
  let calls = 0;
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url, "https://api.example/admin/session");
    assert.equal(options.headers.Authorization, "Bearer fresh-token");
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    return { ok: true, json: async () => ({ shop_domain: "shop.example", role: "support" }) };
  };
  assert.deepEqual(await authorizeAdminSession(
    "https://api.example", { access_token: "fresh-token" }, fetcher,
  ), { shop_domain: "shop.example", role: "support" });
  await assert.rejects(authorizeAdminSession("http://api.example", { access_token: "secret" }, fetcher), /secure API URL/);
  assert.equal(calls, 1);
  await assert.rejects(authorizeAdminSession(
    "https://api.example", { access_token: "token" }, async () => ({ ok: false, status: 403 }),
  ), /does not have administrator access/);
  await assert.rejects(authorizeAdminSession(
    "https://api.example", { access_token: "token" },
    async () => ({ ok: true, json: async () => ({ role: "owner", shop_domain: "" }) }),
  ), /Unable to verify/);
});

test("session changes validate access and cannot restore a signed-out or superseded session", async () => {
  let emit, resolveOld, unsubscribeCalled = false;
  const states = [];
  const client = { auth: {
    onAuthStateChange: (callback) => {
      emit = callback;
      return { data: { subscription: { unsubscribe: () => { unsubscribeCalled = true; } } } };
    },
    getSession: () => new Promise(() => {}),
  } };
  const stop = observeHostedSession(client, (session) => {
    if (session.access_token === "old") return new Promise((resolve) => { resolveOld = resolve; });
    return Promise.resolve({ shop_domain: "shop.example", role: "owner" });
  }, (state) => states.push(state));
  emit("SIGNED_IN", { access_token: "old" });
  await new Promise(setImmediate);
  emit("TOKEN_REFRESHED", { access_token: "new" });
  await new Promise(setImmediate);
  assert.deepEqual(states.at(-1), {
    authenticated: true, principal: { shop_domain: "shop.example", role: "owner" },
  });
  emit("SIGNED_OUT", null);
  resolveOld({ shop_domain: "old.example", role: "owner" });
  await new Promise(setImmediate);
  assert.deepEqual(states.at(-1), { authenticated: false });
  stop();
  assert.equal(unsubscribeCalled, true);
});

test("an unrecognized member never reaches an authenticated state", async () => {
  let emit;
  const states = [];
  const client = { auth: {
    onAuthStateChange: (callback) => {
      emit = callback;
      return { data: { subscription: { unsubscribe() {} } } };
    },
    getSession: () => new Promise(() => {}),
  } };
  const stop = observeHostedSession(client, async () => {
    throw new Error("This account does not have administrator access.");
  }, (state) => states.push(state));
  emit("SIGNED_IN", { access_token: "nonmember" });
  await new Promise(setImmediate);
  assert.equal(states.some((state) => state.authenticated === true), false);
  assert.match(states.at(-1).error, /does not have administrator access/);
  stop();
});
