# CMS Integration Guide

You have access to a Strapi CMS via 7 tools. Use these to manage content across newsletters, social posts, and blog posts.

## Available Tools

| Tool | Purpose |
|------|---------|
| `cms_create` | Create a new draft with optional content brief |
| `cms_update` | Update an existing draft (by documentId or slug) |
| `cms_list` | List/filter content items with pagination |
| `cms_get` | Get full detail on a single item |
| `cms_publish` | Publish immediately or schedule for later |
| `cms_status` | Check delivery and workflow status |
| `cms_delete` | Delete permanently or unpublish (revert to draft) |

## Content Types

### newsletter
Email newsletters distributed via GoHighLevel.
- **Required**: title, brand, subject_line, market_overview, edition_date
- **Key fields**: html_body, featured_properties (JSON), news_items (JSON), sender_email
- **Brands**: `CRE-11TRUST` (ElevenTrust CRE), `LIFEINSUR` (Anchorpoint Insurance)

### social-post
Social media content for Meta, Twitter/X, LinkedIn.
- **Required**: title, brand, platform, headline, body
- **Key fields**: cta_text, cta_url, image_url, overlay_style, scheduled_date
- **Platforms**: instagram, facebook, twitter, linkedin
- **Overlay styles**: dark-bottom, brand-bottom, brand-full, dark-full

### blog-post
Blog articles for portfolio site and insurance site.
- **Required**: title, slug
- **Key fields**: content (markdown), excerpt, category, tag, site, image_url
- **Sites**: portfolio, insurance
- **Categories**: finance, health, politics, tech, personal

## Workflows

### Creating content from research
1. Use `cms_create` with a `brief` object containing your research, outline, and sources
2. Set `request_id` for idempotency (prevents duplicate creation on retry)
3. The item is created as a **draft** — it won't be visible publicly until published

### Updating a draft
1. Use `cms_update` with either `documentId` or `slug` to find the item
2. Update any fields — the `brief` parameter merges into existing brief (additive)
3. You can incrementally build up content across multiple updates

### Publishing
1. Use `cms_publish` with just `documentId` for immediate publishing
2. Or set `scheduledDate` (ISO 8601, e.g., `2026-02-20T09:00:00Z`) for future scheduling
3. Immediate publish triggers Strapi webhooks → n8n distributes to platforms
4. Scheduled items are picked up by the n8n cron every 15 minutes

### Checking status
1. Use `cms_status` to see publish state, delivery status, errors, platform IDs
2. Delivery statuses: pending → scheduled → sending → delivered (or failed)

## Content Brief Format

When creating content, attach research via the `brief` parameter:

```json
{
  "client": "ElevenTrust",
  "campaign": "Q1 2026 CRE",
  "channel": "instagram",
  "persona": "Commercial real estate investors, 35-55",
  "goal": "Drive traffic to listing page",
  "tone": "Professional, data-driven",
  "length": "short",
  "research_summary": "Key findings from your research...",
  "outline": ["Hook point", "Body section", "CTA"],
  "sources": ["https://example.com/source1"]
}
```

## Error Handling

- If a tool returns an error message starting with "Error:", the operation failed
- Common errors: 404 (item not found), 400 (validation — missing required field), 403 (token permissions)
- Use `request_id` on `cms_create` to safely retry without duplicating content
