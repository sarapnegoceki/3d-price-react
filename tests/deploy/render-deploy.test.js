import assert from "node:assert/strict";
import test from "node:test";
import { deployRender } from "../../scripts/deploy-render.mjs";

const commit = "a".repeat(40);
const configuration = {
  hookUrl: "https://api.render.com/deploy/srv-test?key=test-only",
  appUrl: "https://price.onrender.com/",
  commit,
  wait: async () => {},
  maxChecks: 3,
};

test("Render deployment pins the tested commit and waits until that release is healthy", async () => {
  const calls = [];
  let checks = 0;
  const result = await deployRender({
    ...configuration,
    fetcher: async (url, options) => {
      calls.push({ url: new URL(url), options });
      if (options.method === "POST") return new Response("{}", { status: 200 });
      checks++;
      return Response.json({
        status: "ok",
        commit: checks === 1 ? "b".repeat(40) : commit,
      });
    },
  });
  assert.equal(calls[0].url.searchParams.get("ref"), commit);
  assert.equal(calls[0].options.redirect, "error");
  assert.equal(checks, 2);
  assert.equal(result.commit, commit);
  assert.equal(calls[1].url.pathname, "/api/health");
});

test("Render deployment fails without secrets or for a foreign hook before making a request", async () => {
  let requests = 0;
  const fetcher = async () => {
    requests++;
  };
  for (const overrides of [
    { hookUrl: "" },
    { hookUrl: "https://attacker.example/deploy/srv-test?key=secret" },
    { commit: "main" },
    { appUrl: "http://price.example/" },
  ])
    await assert.rejects(
      deployRender({ ...configuration, ...overrides, fetcher }),
    );
  assert.equal(requests, 0);
});

test("Render rejection and a stale healthy release cannot report a successful deployment", async () => {
  await assert.rejects(
    deployRender({
      ...configuration,
      fetcher: async () => new Response("", { status: 401 }),
    }),
    /HTTP 401/,
  );
  await assert.rejects(
    deployRender({
      ...configuration,
      fetcher: async (_url, options) =>
        options.method === "POST"
          ? new Response("{}")
          : Response.json({ status: "ok", commit: "b".repeat(40) }),
    }),
    /não ficou saudável/,
  );
});
