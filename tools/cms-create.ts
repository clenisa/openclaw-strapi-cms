import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName, AgentMetadata } from "../lib/types.js";

export function createCmsCreateTool(client: StrapiClient, defaultBrand?: string) {
  return {
    name: "cms_create",
    label: "CMS Create",
    description:
      "Create a new content item in the CMS as a draft. Supports newsletters, social posts, and blog posts. " +
      "Optionally attach a content brief (research, outline, sources, persona, goal) via the brief parameter. " +
      "Returns the documentId and slug for future reference.",
    parameters: {
      type: "object",
      required: ["contentType", "title"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to create",
        },
        title: {
          type: "string",
          description: "Content title (used to generate slug)",
        },
        brand: {
          type: "string",
          description: "Brand key (e.g., CRE-11TRUST, LIFEINSUR). Uses default if omitted",
        },
        // Common fields
        body: {
          type: "string",
          description: "Main content body (markdown for blog-post, text for social-post)",
        },
        // Social post fields
        platform: {
          type: "string",
          enum: ["instagram", "facebook", "twitter", "linkedin"],
          description: "Target platform (social-post only)",
        },
        headline: {
          type: "string",
          description: "Post headline (social-post only)",
        },
        cta_text: {
          type: "string",
          description: "Call-to-action text",
        },
        cta_url: {
          type: "string",
          description: "Call-to-action URL",
        },
        image_url: {
          type: "string",
          description: "Featured image URL",
        },
        // Newsletter fields
        subject_line: {
          type: "string",
          description: "Email subject line (newsletter only)",
        },
        market_overview: {
          type: "string",
          description: "Market overview text (newsletter only)",
        },
        // Blog post fields
        excerpt: {
          type: "string",
          description: "Short excerpt/summary (blog-post only)",
        },
        category: {
          type: "string",
          enum: ["finance", "health", "politics", "tech", "personal"],
          description: "Category (blog-post only)",
        },
        tag: {
          type: "string",
          description: "Post tag (blog-post only, default: Article)",
        },
        site: {
          type: "string",
          enum: ["portfolio", "insurance"],
          description: "Target site (blog-post only, default: portfolio)",
        },
        // Brief / research metadata
        brief: {
          type: "object",
          description: "Content brief with research and planning info",
          properties: {
            client: { type: "string", description: "Client name" },
            campaign: { type: "string", description: "Campaign name" },
            channel: { type: "string", description: "Target channel" },
            persona: { type: "string", description: "Target audience description" },
            goal: { type: "string", description: "Content goal / CTA objective" },
            tone: { type: "string", description: "Desired tone (e.g., professional, casual)" },
            length: { type: "string", description: "Desired length (short, medium, long)" },
            research_summary: { type: "string", description: "Summary of research findings" },
            outline: {
              type: "array",
              items: { type: "string" },
              description: "Bullet-point content outline",
            },
            sources: {
              type: "array",
              items: { type: "string" },
              description: "Source URLs or references",
            },
            deadline: { type: "string", description: "Target completion date (ISO 8601)" },
          },
        },
        request_id: {
          type: "string",
          description: "Idempotency key. If a content item with this request_id already exists, it will be returned instead of creating a duplicate",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const {
        contentType,
        title,
        brand,
        body,
        platform,
        headline,
        cta_text,
        cta_url,
        image_url,
        subject_line,
        market_overview,
        excerpt,
        category,
        tag,
        site,
        brief,
        request_id,
      } = params as {
        contentType: ContentTypeName;
        title: string;
        brand?: string;
        body?: string;
        platform?: string;
        headline?: string;
        cta_text?: string;
        cta_url?: string;
        image_url?: string;
        subject_line?: string;
        market_overview?: string;
        excerpt?: string;
        category?: string;
        tag?: string;
        site?: string;
        brief?: Record<string, unknown>;
        request_id?: string;
      };

      // Idempotency check
      if (request_id) {
        const existing = await client.findByRequestId(contentType, request_id);
        if (existing) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  action: "existing_returned",
                  message: `Content with request_id "${request_id}" already exists`,
                  documentId: existing.documentId,
                  slug: existing.slug,
                  title: existing.title,
                }, null, 2),
              },
            ],
          };
        }
      }

      // Build slug: lowercase, hyphenated, with timestamp for uniqueness
      const timestamp = Date.now().toString(36);
      const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${timestamp}`;

      // Build agent_metadata
      const agentMetadata: AgentMetadata = {
        agent: "opal",
        created_by_agent: true,
        agent_version: "1.0.0",
      };
      if (request_id) agentMetadata.request_id = request_id;
      if (brief) agentMetadata.brief = brief as any;

      // Build content data based on type
      const data: Record<string, unknown> = {
        title,
        slug,
        brand: brand ?? defaultBrand,
        agent_metadata: agentMetadata,
      };

      if (image_url) data.image_url = image_url;

      if (contentType === "social-post") {
        if (headline) data.headline = headline;
        if (body) data.body = body;
        if (platform) data.platform = platform;
        if (cta_text) data.cta_text = cta_text;
        if (cta_url) data.cta_url = cta_url;
        data.delivery_status = "pending";
      } else if (contentType === "newsletter") {
        if (subject_line) data.subject_line = subject_line;
        if (market_overview) data.market_overview = market_overview;
        if (body) data.html_body = body;
        data.delivery_status = "pending";
        data.edition_date = new Date().toISOString().split("T")[0];
      } else if (contentType === "blog-post") {
        if (body) data.content = body;
        if (excerpt) data.excerpt = excerpt;
        if (category) data.category = category;
        if (tag) data.tag = tag;
        if (site) data.site = site;
      }

      const item = await client.create(contentType, data);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              action: "created",
              contentType,
              documentId: item.documentId,
              slug: item.slug ?? slug,
              title,
              status: "draft",
            }, null, 2),
          },
        ],
      };
    },
  };
}
