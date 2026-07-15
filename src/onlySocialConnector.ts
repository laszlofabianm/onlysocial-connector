import { readFile } from "node:fs/promises";
import { basename } from "node:path";

export interface OnlySocialConnectorConfig {
  accessToken: string;
  workspaceUuid?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImplementation?: typeof fetch;
}

export type OnlySocialPostStatus =
  | "draft"
  | "scheduled"
  | "queue"
  | "published"
  | "failed"
  | "pending_approval";

export interface OnlySocialWorkspace {
  uuid: string;
  name: string;
  [key: string]: unknown;
}

export interface OnlySocialAccount {
  id: number | string;
  uuid?: string;
  name?: string;
  username?: string;
  provider?: string;
  platform?: string;
  authorized?: boolean;
  [key: string]: unknown;
}

export interface OnlySocialMedia {
  id?: number | string;
  uuid?: string;
  name?: string;
  url?: string;
  path?: string;
  mime_type?: string;
  type?: "image" | "video" | string;
  thumb_url?: string;
  alt_text?: string;
  [key: string]: unknown;
}

export interface OnlySocialPostContent {
  body: string;
  media: Array<number | string | OnlySocialMedia>;
  url: string;
}

export interface OnlySocialPostVersion {
  account_id: number | string;
  is_original: boolean;
  content: OnlySocialPostContent[];
  options?: Record<string, unknown>;
}

export interface OnlySocialPostPayload {
  accounts: Array<number | string>;
  versions: OnlySocialPostVersion[];
  tags?: unknown[];
  date?: string | null;
  time?: string;
  until_date?: string | null;
  until_time?: string;
  repeat_frequency?: string | null;
  short_link_provider?: string | null;
  short_link_provider_id?: number | string | null;
  [key: string]: unknown;
}

export type OnlySocialCreatePostInput = OnlySocialPostPayload;
export type OnlySocialScheduleInput =
  | { postNow: boolean }
  | { date: string; time: string };

export interface OnlySocialPost {
  id: number | string;
  uuid?: string;
  status?: OnlySocialPostStatus | string;
  scheduled_at?: string | null;
  published_at?: string | null;
  failed_at?: string | null;
  accounts?: OnlySocialAccount[];
  versions?: OnlySocialPostVersion[];
  tags?: unknown[];
  [key: string]: unknown;
}

export interface OnlySocialListPostsParams {
  page?: number;
  perPage?: number;
  status?: OnlySocialPostStatus;
  accountId?: number | string;
  from?: string;
  to?: string;
}

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";
type DataResponse<T> = { data: T };

export class OnlySocialApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "OnlySocialApiError";
    this.status = status;
    this.payload = payload;
  }
}

export class OnlySocialConnector {
  private readonly baseUrl: string;
  private readonly accessToken: string;
  private readonly workspaceUuid?: string;
  private readonly timeoutMs: number;
  private readonly fetchImplementation: typeof fetch;

  constructor(config: OnlySocialConnectorConfig) {
    if (!config.accessToken) {
      throw new Error("Missing OnlySocial access token.");
    }

    this.baseUrl = config.baseUrl ?? "https://app.onlysocial.io/os/api/";
    this.accessToken = config.accessToken;
    this.workspaceUuid = config.workspaceUuid;
    this.timeoutMs = config.timeoutMs ?? 20000;
    this.fetchImplementation = config.fetchImplementation ?? fetch;
  }

  listWorkspaces(): Promise<OnlySocialWorkspace[]> {
    return this.requestData("GET", "workspaces");
  }

  listAccounts(
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialAccount[]> {
    return this.requestData("GET", `${workspaceUuid}/accounts`);
  }

  listPosts(
    params: OnlySocialListPostsParams = {},
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost[]> {
    return this.requestData(
      "GET",
      `${workspaceUuid}/posts${this.toQueryString(params)}`
    );
  }

  getPost(
    postId: number | string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData("GET", `${workspaceUuid}/posts/${postId}`);
  }

  createPost(
    input: OnlySocialCreatePostInput,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData("POST", `${workspaceUuid}/posts`, input);
  }

  updatePost(
    postId: number | string,
    input: Partial<OnlySocialCreatePostInput>,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData("PUT", `${workspaceUuid}/posts/${postId}`, input);
  }

  schedulePost(
    postId: number | string,
    input: OnlySocialScheduleInput,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData(
      "POST",
      `${workspaceUuid}/posts/schedule/${postId}`,
      input
    );
  }

  addPostToQueue(
    postId: number | string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData(
      "POST",
      `${workspaceUuid}/posts/add-to-queue/${postId}`
    );
  }

  queuePost(
    postId: number | string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.addPostToQueue(postId, workspaceUuid);
  }

  approvePost(
    postId: number | string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialPost> {
    return this.requestData("POST", `${workspaceUuid}/posts/approve/${postId}`);
  }

  deletePost(
    postId: number | string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<unknown> {
    return this.request("DELETE", `${workspaceUuid}/posts/${postId}`);
  }

  buildSimplePost(input: {
    accountIds: Array<number | string>;
    body: string;
    media?: Array<number | string | OnlySocialMedia>;
    url?: string;
    tags?: unknown[];
    date?: string | null;
    time?: string;
    options?: Record<string, unknown>;
  }): OnlySocialCreatePostInput {
    return {
      accounts: input.accountIds,
      versions: [
        {
          account_id: 0,
          is_original: true,
          content: [
            {
              body: input.body,
              media: input.media ?? [],
              url: input.url ?? ""
            }
          ],
          options: input.options ?? {}
        }
      ],
      tags: input.tags ?? [],
      date: input.date ?? null,
      time: input.time ?? "",
      until_date: null,
      until_time: "",
      repeat_frequency: null,
      short_link_provider: null,
      short_link_provider_id: null
    };
  }

  uploadMediaFromUrl(
    url: string,
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialMedia> {
    return this.requestData("POST", `${workspaceUuid}/media`, { file: url });
  }

  async uploadMediaFromFile(
    filePath: string,
    mimeType = "application/octet-stream",
    options: { altText?: string; fileName?: string } = {},
    workspaceUuid = this.requireWorkspaceUuid()
  ): Promise<OnlySocialMedia> {
    const bytes = await readFile(filePath);
    const form = new FormData();
    form.append(
      "file",
      new Blob([bytes], { type: mimeType }),
      options.fileName ?? basename(filePath)
    );
    if (options.altText) form.append("alt_text", options.altText);

    return this.requestData("POST", `${workspaceUuid}/media`, form);
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    body?: unknown
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const isFormData = body instanceof FormData;
      const response = await this.fetchImplementation(new URL(path, this.baseUrl), {
        method,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          Accept: "application/json",
          ...(body === undefined || isFormData
            ? {}
            : { "Content-Type": "application/json" })
        },
        body:
          body === undefined
            ? undefined
            : isFormData
              ? body
              : JSON.stringify(body),
        signal: controller.signal
      });

      const text = await response.text();
      const payload = text ? this.parseResponse(text) : null;

      if (!response.ok) {
        const message =
          typeof (payload as { message?: unknown })?.message === "string"
            ? (payload as { message: string }).message
            : `OnlySocial request failed with HTTP ${response.status}`;
        throw new OnlySocialApiError(message, response.status, payload);
      }

      return payload as T;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async requestData<T>(
    method: HttpMethod,
    path: string,
    body?: unknown
  ): Promise<T> {
    const payload = await this.request<DataResponse<T> | T>(method, path, body);
    return this.hasData(payload) ? payload.data : (payload as T);
  }

  private parseResponse(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private hasData<T>(payload: DataResponse<T> | T): payload is DataResponse<T> {
    return typeof payload === "object" && payload !== null && "data" in payload;
  }

  private toQueryString(params: object): string {
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      query.set(this.toSnakeCase(key), String(value));
    }

    const serialized = query.toString();
    return serialized ? `?${serialized}` : "";
  }

  private toSnakeCase(value: string): string {
    return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  }

  private requireWorkspaceUuid(): string {
    if (!this.workspaceUuid) {
      throw new Error("Missing OnlySocial workspace UUID.");
    }

    return this.workspaceUuid;
  }
}
