// ── Strapi response shapes ──────────────────────────────────────────

export type StrapiError = {
  status: number;
  name: string;
  message: string;
  details?: Record<string, unknown>;
};

export type StrapiItem = {
  id: number;
  documentId: string;
  [key: string]: unknown;
};

export type StrapiPage = {
  data: StrapiItem[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
};

// ── Content types supported ─────────────────────────────────────────

export const CONTENT_TYPES = {
  "newsletter": "newsletters",
  "social-post": "social-posts",
  "blog-post": "blog-posts",
} as const;

export type ContentTypeName = keyof typeof CONTENT_TYPES;

// ── Brief metadata (stored in agent_metadata JSON field) ────────────

export type ContentBrief = {
  client?: string;
  campaign?: string;
  channel?: string;
  persona?: string;
  goal?: string;
  tone?: string;
  length?: string;
  research_summary?: string;
  outline?: string[];
  sources?: string[];
  deadline?: string;
};

export type AgentMetadata = {
  request_id?: string;
  agent?: string;
  agent_version?: string;
  created_by_agent?: boolean;
  brief?: ContentBrief;
  [key: string]: unknown;
};

// ── Plugin config ───────────────────────────────────────────────────

export type PluginConfig = {
  strapiUrl: string;
  strapiApiToken: string;
  defaultBrand?: string;
};
