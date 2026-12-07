import {
  formatRepository,
  getIntegrationStatus,
} from "@/components/project/integrations/get-integration-status";
import type { IntegrationId } from "@/components/project/integrations/integration-definitions";
import useGetGenericWebhookIntegration from "@/hooks/queries/generic-webhook-integration/use-get-generic-webhook-integration";
import useGetGiteaIntegration from "@/hooks/queries/gitea-integration/use-get-gitea-integration";
import useGetGithubIntegration from "@/hooks/queries/github-integration/use-get-github-integration";
import useGetGitlabIntegration from "@/hooks/queries/gitlab-integration/use-get-gitlab-integration";

// Shares query keys with the per-integration settings panels, so opening a
// panel reuses what the list already loaded.
export function useIntegrationStatuses(projectId: string) {
  const github = useGetGithubIntegration(projectId);
  const gitea = useGetGiteaIntegration(projectId);
  const gitlab = useGetGitlabIntegration(projectId);
  const webhook = useGetGenericWebhookIntegration(projectId);

  const statuses = {
    github: getIntegrationStatus({
      queryStatus: github.status,
      hasData: github.data !== undefined,
      configured: Boolean(github.data),
      isActive: github.data?.isActive,
      detail: formatRepository(
        github.data?.repositoryOwner,
        github.data?.repositoryName,
      ),
    }),
    gitea: getIntegrationStatus({
      queryStatus: gitea.status,
      hasData: gitea.data !== undefined,
      configured: Boolean(gitea.data),
      isActive: gitea.data?.isActive,
      detail: formatRepository(
        gitea.data?.repositoryOwner,
        gitea.data?.repositoryName,
      ),
    }),
    gitlab: getIntegrationStatus({
      queryStatus: gitlab.status,
      hasData: gitlab.data !== undefined,
      configured: Boolean(gitlab.data),
      isActive: gitlab.data?.isActive,
      detail: gitlab.data?.projectPath,
    }),
    webhook: getIntegrationStatus({
      queryStatus: webhook.status,
      hasData: webhook.data !== undefined,
      configured: Boolean(webhook.data?.webhookConfigured),
      isActive: webhook.data?.isActive,
    }),
  };
  const queries = {
    github,
    gitea,
    gitlab,
    webhook,
  };

  return {
    statuses,
    retry: (id: IntegrationId) => {
      void queries[id].refetch();
    },
  };
}
