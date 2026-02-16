import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsStatusTool(client: StrapiClient) {
  return {
    name: "cms_status",
    label: "CMS Status",
    description:
      "Check the current workflow and delivery status of a content item. " +
      "Returns publish state, delivery status, delivery timestamp, any errors, " +
      "and platform-specific IDs (platform_post_id for social, ghl_campaign_id for newsletter).",
    parameters: {
      type: "object",
      required: ["contentType", "documentId"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to check",
        },
        documentId: {
          type: "string",
          description: "Strapi documentId of the item",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const { contentType, documentId } = params as {
        contentType: ContentTypeName;
        documentId: string;
      };

      const item = await client.findOne(contentType, documentId);

      const status: Record<string, unknown> = {
        contentType,
        documentId,
        title: item.title,
        publishStatus: item.publishedAt ? "published" : "draft",
        publishedAt: item.publishedAt ?? null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };

      // Delivery fields (present on newsletter and social-post)
      if (contentType !== "blog-post") {
        status.delivery_status = item.delivery_status ?? null;
        status.delivered_at = item.delivered_at ?? null;
        status.delivery_errors = item.delivery_errors ?? null;
        status.scheduled_date = item.scheduled_date ?? null;
      }

      // Type-specific identifiers
      if (contentType === "social-post") {
        status.platform = item.platform ?? null;
        status.platform_post_id = item.platform_post_id ?? null;
      } else if (contentType === "newsletter") {
        status.ghl_campaign_id = item.ghl_campaign_id ?? null;
        status.recipients_count = item.recipients_count ?? null;
      }

      // Agent metadata summary
      const meta = item.agent_metadata as Record<string, unknown> | null;
      if (meta) {
        status.agent = meta.agent ?? null;
        status.request_id = meta.request_id ?? null;
        status.has_brief = !!meta.brief;
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(status, null, 2),
          },
        ],
      };
    },
  };
}
