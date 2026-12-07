import { genericWebhookPlugin } from "./generic-webhook";
import { giteaPlugin } from "./gitea";
import { githubPlugin, initializeGitHubPlugin } from "./github";
import { gitlabPlugin } from "./gitlab";
import { initializeEventSubscriptions, registerPlugin } from "./registry";

export const integrationPlugins = [
  githubPlugin,
  giteaPlugin,
  gitlabPlugin,
  genericWebhookPlugin,
];

export function initializePlugins() {
  console.log("Initializing plugins...");

  for (const plugin of integrationPlugins) {
    registerPlugin(plugin);
  }
  initializeGitHubPlugin();
  initializeEventSubscriptions();

  console.log("✅ Plugins initialized");
}

export * from "./registry";
export * from "./types";
