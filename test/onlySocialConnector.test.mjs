import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  OnlySocialApiError,
  OnlySocialConnector,
} from "../dist/index.js";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("listPosts sends auth, workspace, and snake_case query parameters", async () => {
  let request;
  const connector = new OnlySocialConnector({
    accessToken: "test-token",
    workspaceUuid: "workspace-123",
    fetchImplementation: async (url, init) => {
      request = { url: String(url), init };
      return jsonResponse({ data: [{ id: 42 }] });
    },
  });

  const posts = await connector.listPosts({ page: 2, perPage: 25, status: "scheduled" });

  assert.deepEqual(posts, [{ id: 42 }]);
  const url = new URL(request.url);
  assert.equal(url.pathname, "/os/api/workspace-123/posts");
  assert.equal(url.searchParams.get("per_page"), "25");
  assert.equal(url.searchParams.get("status"), "scheduled");
  assert.equal(request.init.headers.Authorization, "Bearer test-token");
});

test("buildSimplePost keeps Pinterest board options", () => {
  const connector = new OnlySocialConnector({ accessToken: "test-token" });
  const post = connector.buildSimplePost({
    accountIds: [123],
    body: "Open the guide",
    media: [456],
    url: "https://example.com/guide",
    options: {
      pinterest: {
        title: "Guide",
        link: "https://example.com/guide",
        boards: { "account-0": "pinterest-board-id" },
      },
    },
  });

  assert.deepEqual(post.accounts, [123]);
  assert.deepEqual(post.versions[0].content[0].media, [456]);
  assert.equal(
    post.versions[0].options.pinterest.boards["account-0"],
    "pinterest-board-id",
  );
});

test("API errors expose status and parsed response payload", async () => {
  const connector = new OnlySocialConnector({
    accessToken: "test-token",
    workspaceUuid: "workspace-123",
    fetchImplementation: async () => jsonResponse({ message: "Invalid post" }, 422),
  });

  await assert.rejects(
    connector.getPost("bad-post"),
    (error) => {
      assert.ok(error instanceof OnlySocialApiError);
      assert.equal(error.status, 422);
      assert.equal(error.message, "Invalid post");
      assert.deepEqual(error.payload, { message: "Invalid post" });
      return true;
    },
  );
});

test("workspace-scoped methods reject a missing workspace UUID", async () => {
  const connector = new OnlySocialConnector({ accessToken: "test-token" });

  assert.throws(() => connector.listAccounts(), /workspace UUID/i);
});

test("uploadMediaFromFile sends multipart file data", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "onlysocial-connector-"));
  const filePath = path.join(directory, "creative.jpg");
  await writeFile(filePath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));

  try {
    let body;
    const connector = new OnlySocialConnector({
      accessToken: "test-token",
      workspaceUuid: "workspace-123",
      fetchImplementation: async (_url, init) => {
        body = init.body;
        return jsonResponse({ data: { id: 99 } });
      },
    });

    const media = await connector.uploadMediaFromFile(filePath, "image/jpeg", {
      altText: "Creative alt text",
    });

    assert.deepEqual(media, { id: 99 });
    assert.ok(body instanceof FormData);
    assert.equal(body.get("alt_text"), "Creative alt text");
    const file = body.get("file");
    assert.equal(file.name, "creative.jpg");
    assert.equal(file.type, "image/jpeg");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
