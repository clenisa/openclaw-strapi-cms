import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsGetTool(client: StrapiClient) {
  return {
    name: "cms_get",
    label: "CMS Get",
    description:
      "Get the full details of a single content item by documentId or slug. " +
      "Returns all fields including agent_metadata (brief, research, sources).",
    parameters: {
      type: "object",
      required: ["contentType"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to retrieve",
        },
        documentId: {
          type: "string",
          description: "Strapi documentId of the item",
        },
        slug: {
          type: "string",
          description: "Alternative: look up item by slug",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const { contentType, documentId, slug } = params as {
        contentType: ContentTypeName;
        documentId?: string;
        slug?: string;
      };

      let item;
      if (documentId) {
        item = await client.findOne(contentType, documentId);
      } else if (slug) {
        item = await client.findBySlug(contentType, slug);
      } else {
        return {
          content: [{ type: "text", text: "Error: Provide either documentId or slug" }],
        };
      }

      if (!item) {
        return {
          content: [{ type: "text", text: `Error: No ${contentType} found` }],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(item, null, 2),
          },
        ],
      };
    },
  };
}
