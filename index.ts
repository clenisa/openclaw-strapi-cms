import { StrapiClient } from "./lib/strapi-client.js";
import type { PluginConfig } from "./lib/types.js";
import { createCmsCreateTool } from "./tools/cms-create.js";
import { createCmsUpdateTool } from "./tools/cms-update.js";
import { createCmsListTool } from "./tools/cms-list.js";
import { createCmsGetTool } from "./tools/cms-get.js";
import { createCmsPublishTool } from "./tools/cms-publish.js";
import { createCmsStatusTool } from "./tools/cms-status.js";
import { createCmsDeleteTool } from "./tools/cms-delete.js";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default {
  id: "openclaw-strapi-cms",
  name: "Strapi CMS",
  description: "Full content lifecycle management for Strapi v5",

  register(api: any) {
    const config = api.pluginConfig as PluginConfig | undefined;

    if (!config?.strapiUrl || !config?.strapiApiToken) {
      api.logger.error(
        "openclaw-strapi-cms: Missing required config. Set strapiUrl and strapiApiToken in plugin config.",
      );
      return;
    }

    const client = new StrapiClient(config.strapiUrl, config.strapiApiToken);

    api.logger.info(`Strapi CMS plugin connected to ${config.strapiUrl}`);

    // Register all 7 tools
    api.registerTool(createCmsCreateTool(client, config.defaultBrand));
    api.registerTool(createCmsUpdateTool(client));
    api.registerTool(createCmsListTool(client));
    api.registerTool(createCmsGetTool(client));
    api.registerTool(createCmsPublishTool(client));
    api.registerTool(createCmsStatusTool(client));
    api.registerTool(createCmsDeleteTool(client));

    // Inject CMS context into agent on session start
    let cmsDoc: string;
    try {
      cmsDoc = readFileSync(join(__dirname, "CMS_INTEGRATION.md"), "utf-8");
    } catch {
      api.logger.warn("CMS_INTEGRATION.md not found, skipping context injection");
      cmsDoc = "";
    }

    if (cmsDoc) {
      api.on("before_agent_start", async () => {
        return {
          prependContext: `\n<cms-integration>\n${cmsDoc}\n</cms-integration>\n`,
        };
      });
    }
  },
};
