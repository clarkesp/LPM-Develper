import { describe, expect, it } from "vite-plus/test";
import { filterEnabledIntegrations } from "./filter-enabled-integrations";
import type { IntegrationDefinition } from "./integration-definitions";

const definition = (id: IntegrationDefinition["id"]) =>
  ({ id }) as IntegrationDefinition;

describe("filterEnabledIntegrations", () => {
  it("drops turned-off providers, mapping the generic webhook name", () => {
    const all = [
      definition("github"),
      definition("gitlab"),
      definition("webhook"),
    ];
    expect(
      filterEnabledIntegrations(all, ["gitlab", "generic-webhook"]).map(
        (integration) => integration.id,
      ),
    ).toEqual(["github"]);
    expect(filterEnabledIntegrations(all, [])).toEqual(all);
    expect(
      filterEnabledIntegrations(all, ["github", "gitlab", "generic-webhook"], {
        github: { state: "connected" },
        gitlab: { state: "disconnected" },
        webhook: { state: "paused" },
      }).map((integration) => integration.id),
    ).toEqual(["github", "webhook"]);
  });
});
