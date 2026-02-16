import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsPublishTool(client: StrapiClient) {
  return {
    name: "cms_publish",
    label: "CMS Publish",
    description:
      "Publish a draft content item or schedule it for future publishing. " +
      "If scheduledDate is set and in the future, the item is marked as 'scheduled' for the n8n cron to pick up. " +
      "If no scheduledDate (or it's in the past), the item is published immediately (triggering webhooks for distribution).",
    parameters: {
      type: "object",
      required: ["contentType", "documentId"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to publish",
        },
        documentId: {
          type: "string",
          description: "Strapi documentId of the item to publish",
        },
        scheduledDate: {
          type: "string",
          description: "ISO 8601 datetime for scheduled publishing (e.g., 2026-02-20T09:00:00Z). If in the future, item is scheduled instead of published immediately",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const { contentType, documentId, scheduledDate } = params as {
        contentType: ContentTypeName;
        documentId: string;
        scheduledDate?: string;
      };

      // Check if scheduling (future date)
      if (scheduledDate) {
        const schedDate = new Date(scheduledDate);
        const now = new Date();

        if (schedDate > now) {
          // Schedule for future: set date + status, don't publish yet
          await client.update(contentType, documentId, {
            scheduled_date: scheduledDate,
            delivery_status: "scheduled",
          });

          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  action: "scheduled",
                  contentType,
                  documentId,
                  scheduledDate,
                  message: "Item scheduled. The n8n cron will publish and distribute it at the scheduled time.",
                }, null, 2),
              },
            ],
          };
        }
      }

      // Immediate publish
      const published = await client.publish(contentType, documentId);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              action: "published",
              contentType,
              documentId,
              publishedAt: published.publishedAt,
              message: "Item published. Strapi webhook will trigger distribution via n8n.",
            }, null, 2),
          },
        ],
      };
    },
  };
}
