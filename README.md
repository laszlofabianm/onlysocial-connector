# OnlySocial Connector

An unofficial TypeScript connector for the OnlySocial API. It provides a small,
dependency-free client for workspaces, social accounts, posts, scheduling, and
media uploads.

## Features

- List workspaces and connected social accounts
- Create, read, update, schedule, queue, approve, and delete posts
- Upload media from a local file or remote URL
- Configure provider-specific options, including Pinterest boards
- Inject a custom `fetch` implementation for tests or custom runtimes
- Typed API errors with HTTP status and response payload

## Requirements

- Node.js 20 or newer
- An OnlySocial access token
- An OnlySocial workspace UUID for workspace-scoped operations

## Setup

```bash
npm install
cp .env.example .env
npm run build
```

Add your credentials to `.env`:

```dotenv
ONLYSOCIAL_ACCESS_TOKEN=your-access-token
ONLYSOCIAL_WORKSPACE_UUID=your-workspace-uuid
```

Never commit `.env` or paste a live access token into source code.

## Quick Start

```js
import {
  OnlySocialConnector,
  getRequiredEnv,
  readEnvFile,
} from "onlysocial-connector";

const env = await readEnvFile();
const connector = new OnlySocialConnector({
  accessToken: getRequiredEnv(env, "ONLYSOCIAL_ACCESS_TOKEN"),
  workspaceUuid: getRequiredEnv(env, "ONLYSOCIAL_WORKSPACE_UUID"),
});

const accounts = await connector.listAccounts();
console.log(accounts);
```

Run the included example after configuring `.env`:

```bash
npm run build
npm run example:list-accounts
```

## Create And Schedule A Post

```js
const post = await connector.createPost(
  connector.buildSimplePost({
    accountIds: [12345],
    body: "A concise social post with a clear call to action.",
    url: "https://example.com/?utm_source=social&utm_medium=post",
    date: "2026-07-20",
    time: "10:15",
  }),
);

await connector.schedulePost(post.uuid ?? post.id, { postNow: false });
```

Use `postNow: true` to publish immediately.

## Upload Media

```js
const media = await connector.uploadMediaFromFile(
  "./creative.jpg",
  "image/jpeg",
  { altText: "Product offer creative" },
);

const post = await connector.createPost(
  connector.buildSimplePost({
    accountIds: [12345],
    body: "Post copy",
    media: [media.id],
  }),
);
```

## Pinterest Board Example

Pinterest requires a board selection. The key in `boards` corresponds to the
account's zero-based position in `accountIds`.

```js
const media = await connector.uploadMediaFromFile(
  "./pin.jpg",
  "image/jpeg",
  { altText: "Pinterest pin creative" },
);

const post = await connector.createPost(
  connector.buildSimplePost({
    accountIds: [12345],
    body: "Open the full guide.",
    media: [media.id],
    url: "https://example.com/guide?utm_source=pinterest&utm_medium=social",
    date: "2026-07-20",
    time: "10:15",
    options: {
      pinterest: {
        title: "A clear Pinterest title",
        link: "https://example.com/guide?utm_source=pinterest&utm_medium=social",
        boards: {
          "account-0": "YOUR_PINTEREST_BOARD_ID",
        },
      },
    },
  }),
);

await connector.schedulePost(post.uuid ?? post.id, { postNow: false });
```

Board names are not accepted in place of board IDs. Obtain the ID from your
OnlySocial account data or browser/API response, then use the ID of the board
you want to publish to.

## Available Methods

- `listWorkspaces()`
- `listAccounts()`
- `listPosts(query?)`
- `getPost(postId)`
- `createPost(input)`
- `updatePost(postId, input)`
- `schedulePost(postId, options?)`
- `queuePost(postId)`
- `approvePost(postId)`
- `deletePost(postId)`
- `uploadMediaFromFile(path, mimeType?, options?)`
- `uploadMediaFromUrl(url)`
- `buildSimplePost(input)`

## Updating Scheduled Posts

OnlySocial may return a modified scheduled post to draft status. After an
update, schedule it again and preserve its original `date` and `time` when that
is the intended behavior.

`getPost()` responses can contain default option objects for providers that are
not used by the post. Do not send the entire returned `options` object back in
an update. Keep only the options for the target provider, such as `pinterest`,
because another provider's default fields may fail API validation. Likewise,
send media IDs in write requests instead of API-expanded media objects.

## Development

```bash
npm run check
npm test
npm pack --dry-run
```

The test suite uses an injected mock `fetch`; it does not call OnlySocial or
require credentials.

## API Stability

This package is not affiliated with OnlySocial. The API is not treated here as
a stable public contract, so verify behavior against your account before using
bulk publishing workflows.

## License

MIT
