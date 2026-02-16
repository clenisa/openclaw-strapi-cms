import type { StrapiClient } from "../lib/strapi-client.js";
import type { ContentTypeName } from "../lib/types.js";

export function createCmsListTool(client: StrapiClient) {
  return {
    name: "cms_list",
    label: "CMS List",
    description:
      "List and filter content items in the CMS. Returns a paginated summary showing title, slug, " +
      "documentId, status, delivery_status, and scheduled_date for each item.",
    parameters: {
      type: "object",
      required: ["contentType"],
      properties: {
        contentType: {
          type: "string",
          enum: ["newsletter", "social-post", "blog-post"],
          description: "The type of content to list",
        },
        brand: {
          type: "string",
          description: "Filter by brand key (e.g., CRE-11TRUST)",
        },
        status: {
          type: "string",
          enum: ["draft", "published"],
          description: "Filter by publish status",
        },
        deliveryStatus: {
          type: "string",
          enum: ["pending", "scheduled", "sending", "delivered", "partial", "failed", "skipped"],
          description: "Filter by delivery status",
        },
        platform: {
          type: "string",
          enum: ["instagram", "facebook", "twitter", "linkedin"],
          description: "Filter by platform (social-post only)",
        },
        site: {
          type: "string",
          enum: ["portfolio", "insurance"],
          description: "Filter by site (blog-post only)",
        },
        page: {
          type: "number",
          description: "Page number (default: 1)",
        },
        pageSize: {
          type: "number",
          description: "Items per page (default: 25, max: 100)",
        },
        sort: {
          type: "string",
          description: "Sort field and direction (e.g., 'createdAt:desc', 'title:asc')",
        },
      },
    },
    async execute(toolCallId: string, params: any) {
      const {
        contentType,
        brand,
        status,
        deliveryStatus,
        platform,
        site,
        page,
        pageSize,
        sort,
      } = params as {
        contentType: ContentTypeName;
        brand?: string;
        status?: "draft" | "published";
        deliveryStatus?: string;
        platform?: string;
        site?: string;
        page?: number;
        pageSize?: number;
        sort?: string;
      };

      const filters: Record<string, string> = {};
      if (brand) filters.brand = brand;
      if (deliveryStatus) filters.delivery_status = deliveryStatus;
      if (platform) filters.platform = platform;
      if (site) filters.site = site;

      const result = await client.findMany(contentType, {
        filters,
        status,
        page: page ?? 1,
        pageSize: Math.min(pageSize ?? 25, 100),
        sort: sort ?? "createdAt:desc",
      });

      const items = result.data.map((item) => ({
        documentId: item.documentId,
        title: item.title,
        slug: item.slug,
        brand: item.brand,
        status: item.publishedAt ? "published" : "draft",
        delivery_status: item.delivery_status ?? null,
        scheduled_date: item.scheduled_date ?? null,
        platform: item.platform ?? null,
        createdAt: item.createdAt,
      }));

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              contentType,
              items,
              pagination: result.meta.pagination,
            }, null, 2),
          },
        ],
      };
    },
  };
}
