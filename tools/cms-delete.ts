import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsDeleteTool(client: StrapiClient) {
  return {
    name: "cms_delete",
    label: "CMS Delete",
    description:
      "Delete or unpublish a content item. Use action 'unpublish' to revert to draft (reversible), " +
      "or 'delete' to permanently remove the item.",
    parameters: {
      type: "object",
      required: ["contentType", "documentId", "action"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content",
        },
        documentId: {
          type: "string",
          description: "Strapi documentId of the item",
        },
        action: {
          type: "string",
          enum: ["delete", "unpublish"],
          description: "'unpublish' reverts to draft (safe), 'delete' permanently removes",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const { contentType, documentId, action } = params as {
        contentType: ContentTypeName;
        documentId: string;
        action: "delete" | "unpublish";
      };

      if (action === "unpublish") {
        const item = await client.unpublish(contentType, documentId);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                action: "unpublished",
                contentType,
                documentId,
                message: "Item reverted to draft status",
              }, null, 2),
            },
          ],
        };
      }

      // Permanent delete
      await client.delete(contentType, documentId);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              action: "deleted",
              contentType,
              documentId,
              message: "Item permanently deleted",
            }, null, 2),
          },
        ],
      };
    },
  };
}
