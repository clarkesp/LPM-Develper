import { Webhook } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { GiteaIcon } from "@/components/icons/gitea-icon";
import { GithubIcon } from "@/components/icons/github-icon";
import { GitlabIcon } from "@/components/icons/gitlab-icon";
import { GenericWebhookIntegrationSettings } from "@/components/project/generic-webhook-integration-settings";
import { GiteaIntegrationSettings } from "@/components/project/gitea-integration/gitea-integration-settings";
import { GitHubIntegrationSettings } from "@/components/project/github-integration/github-integration-settings";
import { GitlabIntegrationSettings } from "@/components/project/gitlab-integration/gitlab-integration-settings";

export type IntegrationId = "github" | "gitea" | "gitlab" | "webhook";

export type IntegrationDefinition = {
  id: IntegrationId;
  category: "code" | "chat";
  name: string | { key: string };
  descriptionKey: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClassName: string;
  Settings: ComponentType<{ projectId: string }>;
};

export const INTEGRATIONS: IntegrationDefinition[] = [
  {
    id: "github",
    category: "code",
    name: "GitHub",
    descriptionKey: "settings:projectIntegrations.githubSectionSubtitle",
    icon: GithubIcon,
    iconClassName: "text-foreground",
    Settings: GitHubIntegrationSettings,
  },
  {
    id: "gitea",
    category: "code",
    name: "Gitea",
    descriptionKey: "settings:projectIntegrations.giteaSectionSubtitle",
    icon: GiteaIcon,
    iconClassName: "text-[#609926]",
    Settings: GiteaIntegrationSettings,
  },
  {
    id: "gitlab",
    category: "code",
    name: "GitLab",
    descriptionKey: "settings:projectIntegrations.gitlabSectionSubtitle",
    icon: GitlabIcon,
    iconClassName: "text-[#FC6D26]",
    Settings: GitlabIntegrationSettings,
  },
  {
    id: "webhook",
    category: "chat",
    name: { key: "settings:projectIntegrations.genericWebhookSectionTitle" },
    descriptionKey:
      "settings:projectIntegrations.genericWebhookSectionSubtitle",
    icon: Webhook,
    iconClassName: "text-muted-foreground",
    Settings: GenericWebhookIntegrationSettings,
  },
];
