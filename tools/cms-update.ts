import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsUpdateTool(client: StrapiClient) {
  return {
    name: "cms_update",
    label: "CMS Update",
    description:
      "Update an existing content item in the CMS. Look up by documentId or slug. " +
      "Can update any content field and/or merge new data into the agent_metadata.brief.",
    parameters: {
      type: "object",
      required: ["contentType"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to update",
        },
        documentId: {
          type: "string",
          description: "Strapi documentId of the item to update",
        },
        slug: {
          type: "string",
          description: "Alternative: look up item by slug instead of documentId",
        },
        // Updatable fields
        title: { type: "string" },
        body: {
          type: "string",
          description: "Main content body (maps to content/html_body/body depending on type)",
        },
        headline: { type: "string" },
        subject_line: { type: "string" },
        market_overview: { type: "string" },
        excerpt: { type: "string" },
        cta_text: { type: "string" },
        cta_url: { type: "string" },
        image_url: { type: "string" },
        platform: {
          type: "string",
          enum: ["instagram", "facebook", "twitter", "linkedin"],
        },
        category: {
          type: "string",
          enum: ["finance", "health", "politics", "tech", "personal"],
        },
        tag: { type: "string" },
        brand: { type: "string" },
        // Brief merge
        brief: {
          type: "object",
          description: "Brief fields to merge into agent_metadata.brief (additive, not replacing)",
          properties: {
            client: { type: "string" },
            campaign: { type: "string" },
            channel: { type: "string" },
            persona: { type: "string" },
            goal: { type: "string" },
            tone: { type: "string" },
            length: { type: "string" },
            research_summary: { type: "string" },
            outline: { type: "array", items: { type: "string" } },
            sources: { type: "array", items: { type: "string" } },
            deadline: { type: "string" },
          },
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const { contentType, documentId, slug, brief, body, ...fields } = params as {
        contentType: ContentTypeName;
        documentId?: string;
        slug?: string;
        brief?: Record<string, unknown>;
        body?: string;
        [key: string]: unknown;
      };

      // Resolve documentId
      let docId = documentId;
      if (!docId && slug) {
        const item = await client.findBySlug(contentType, slug);
        if (!item) {
          return {
            content: [{ type: "text", text: `Error: No ${contentType} found with slug "${slug}"` }],
          };
        }
        docId = item.documentId;
      }
      if (!docId) {
        return {
          content: [{ type: "text", text: "Error: Provide either documentId or slug" }],
        };
      }

      // Build update payload
      const data: Record<string, unknown> = {};

      // Map body to the correct field per content type
      if (body) {
        if (contentType === "blog-post") data.content = body;
        else if (contentType === "newsletter") data.html_body = body;
        else data.body = body;
      }

      // Copy through direct fields (skip internal params)
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && key !== "contentType") {
          data[key] = value;
        }
      }

      // Merge brief into agent_metadata
      if (brief) {
        const current = await client.findOne(contentType, docId);
        const existingMeta = (current.agent_metadata as Record<string, unknown>) ?? {};
        const existingBrief = (existingMeta.brief as Record<string, unknown>) ?? {};
        data.agent_metadata = {
          ...existingMeta,
          brief: { ...existingBrief, ...brief },
        };
      }

      const updated = await client.update(contentType, docId, data);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              action: "updated",
              contentType,
              documentId: docId,
              updatedFields: Object.keys(data),
            }, null, 2),
          },
        ],
      };
    },
  };
}
