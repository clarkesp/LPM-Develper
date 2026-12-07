import { describe, expect, it } from "vite-plus/test";
import { upsertWorkflowRuleBody } from "./schema";

describe("workflow rules", () => {
  it("accepts a known event for a provider", () => {
    expect(
      upsertWorkflowRuleBody.safeParse({
        integrationType: "github",
        eventType: "pr_merged",
        columnId: "column",
      }).success,
    ).toBe(true);
  });
  it("rejects an unknown event", () => {
    expect(
      upsertWorkflowRuleBody.safeParse({
        integrationType: "github",
        eventType: "deployment_started",
        columnId: "column",
      }).success,
    ).toBe(false);
  });
});
