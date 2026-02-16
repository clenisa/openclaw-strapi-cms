import type { StrapiItem, StrapiPage, StrapiError, ContentTypeName } from "./types.js";
import { CONTENT_TYPES } from "./types.js";

export class StrapiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public strapiError?: StrapiError,
  ) {
    super(message);
    this.name = "StrapiClientError";
  }
}

/**
 * HTTP client for Strapi v5 REST API.
 * Handles auth, pagination, content-type routing, and the documentId convention.
 */
export class StrapiClient {
  private baseUrl: string;
  private token: string;
  private lastRequestTime = 0;
  private minInterval = 100; // 10 req/s rate limit

  constructor(baseUrl: string, apiToken: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.token = apiToken;
  }

  // ── Helpers ───────────────────────────────────────────────────────

  private apiPath(contentType: ContentTypeName): string {
    const plural = CONTENT_TYPES[contentType];
    if (!plural) throw new Error(`Unknown content type: ${contentType}`);
    return `/api/${plural}`;
  }

  private async throttle(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    if (elapsed < this.minInterval) {
      await new Promise((r) => setTimeout(r, this.minInterval - elapsed));
    }
    this.lastRequestTime = Date.now();
  }

  private async request<T>(
    path: string,
    opts: RequestInit = {},
  ): Promise<T> {
    await this.throttle();

    const url = `${this.baseUrl}${path}`;
    const res = await fetch(url, {
      ...opts,
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
        ...opts.headers,
      },
    });

    if (!res.ok) {
      let strapiErr: StrapiError | undefined;
      try {
        const body = await res.json();
        strapiErr = body?.error;
      } catch {
        // non-JSON error body
      }
      throw new StrapiClientError(
        strapiErr?.message ?? `Strapi ${res.status}: ${res.statusText}`,
        res.status,
        strapiErr,
      );
    }

    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  // ── CRUD ──────────────────────────────────────────────────────────

  async create(
    contentType: ContentTypeName,
    data: Record<string, unknown>,
  ): Promise<StrapiItem> {
    const path = this.apiPath(contentType);
    const result = await this.request<{ data: StrapiItem }>(path, {
      method: "POST",
      body: JSON.stringify({ data }),
    });
    return result.data;
  }

  async update(
    contentType: ContentTypeName,
    documentId: string,
    data: Record<string, unknown>,
  ): Promise<StrapiItem> {
    const path = `${this.apiPath(contentType)}/${documentId}`;
    const result = await this.request<{ data: StrapiItem }>(path, {
      method: "PUT",
      body: JSON.stringify({ data }),
    });
    return result.data;
  }

  async delete(
    contentType: ContentTypeName,
    documentId: string,
  ): Promise<void> {
    const path = `${this.apiPath(contentType)}/${documentId}`;
    await this.request<void>(path, { method: "DELETE" });
  }

  // ── Query ─────────────────────────────────────────────────────────

  async findMany(
    contentType: ContentTypeName,
    opts?: {
      filters?: Record<string, string>;
      sort?: string;
      page?: number;
      pageSize?: number;
      status?: "draft" | "published";
    },
  ): Promise<StrapiPage> {
    const params = new URLSearchParams();

    if (opts?.filters) {
      for (const [key, value] of Object.entries(opts.filters)) {
        params.set(`filters[${key}][$eq]`, value);
      }
    }
    if (opts?.sort) params.set("sort", opts.sort);
    if (opts?.page) params.set("pagination[page]", String(opts.page));
    if (opts?.pageSize) params.set("pagination[pageSize]", String(opts.pageSize));
    if (opts?.status) params.set("status", opts.status);

    const qs = params.toString();
    const path = `${this.apiPath(contentType)}${qs ? `?${qs}` : ""}`;
    return this.request<StrapiPage>(path);
  }

  async findOne(
    contentType: ContentTypeName,
    documentId: string,
  ): Promise<StrapiItem> {
    const path = `${this.apiPath(contentType)}/${documentId}`;
    const result = await this.request<{ data: StrapiItem }>(path);
    return result.data;
  }

  async findBySlug(
    contentType: ContentTypeName,
    slug: string,
  ): Promise<StrapiItem | null> {
    const result = await this.findMany(contentType, {
      filters: { slug },
      pageSize: 1,
    });
    return result.data[0] ?? null;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────

  async publish(
    contentType: ContentTypeName,
    documentId: string,
  ): Promise<StrapiItem> {
    const path = `${this.apiPath(contentType)}/${documentId}`;
    // Strapi v5: publish by setting status via PUT
    const result = await this.request<{ data: StrapiItem }>(path, {
      method: "PUT",
      body: JSON.stringify({ data: { publishedAt: new Date().toISOString() } }),
    });
    return result.data;
  }

  async unpublish(
    contentType: ContentTypeName,
    documentId: string,
  ): Promise<StrapiItem> {
    const path = `${this.apiPath(contentType)}/${documentId}`;
    const result = await this.request<{ data: StrapiItem }>(path, {
      method: "PUT",
      body: JSON.stringify({ data: { publishedAt: null } }),
    });
    return result.data;
  }

  // ── Idempotency ───────────────────────────────────────────────────

  async findByRequestId(
    contentType: ContentTypeName,
    requestId: string,
  ): Promise<StrapiItem | null> {
    // Search for items with matching request_id in agent_metadata
    // Strapi JSON field filtering: filters[agent_metadata][request_id][$eq]
    const result = await this.findMany(contentType, {
      filters: { "agent_metadata.request_id": requestId } as any,
      pageSize: 1,
    });
    // Fallback: if Strapi doesn't support nested JSON filter, do client-side check
    if (result.data.length > 0) return result.data[0];
    return null;
  }
}
