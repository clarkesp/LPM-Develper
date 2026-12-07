import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Code2, FolderOpen, GitBranch } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type ProjectFolder = {
  path: string;
  editor: string;
  git: null | {
    branch: string;
    remote: string | null;
    dirtyFiles: number;
    lastCommit: { hash: string; date: string; subject: string } | null;
  };
};

const EDITOR_SCHEMES: Record<string, { scheme: string; label: string }> = {
  vscode: { scheme: "vscode", label: "VS Code" },
  cursor: { scheme: "cursor", label: "Cursor" },
  windsurf: { scheme: "windsurf", label: "Windsurf" },
  zed: { scheme: "zed", label: "Zed" },
};

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:1337";

async function fetchProjectFolder(projectId: string) {
  const res = await fetch(
    `${apiUrl}/api/local/projects/${encodeURIComponent(projectId)}/folder`,
    { credentials: "include" },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { folder: ProjectFolder | null };
  return data.folder;
}

/** Local folder + git info for a project (LPM local mode). Renders nothing if no folder matches. */
export function LocalFolderBadge({ projectId }: { projectId: string }) {
  const { data: folder } = useQuery({
    queryKey: ["local-project-folder", projectId],
    queryFn: () => fetchProjectFolder(projectId),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  if (!folder) return null;

  const editor = EDITOR_SCHEMES[folder.editor] ?? EDITOR_SCHEMES.vscode;
  const commit = folder.git?.lastCommit;

  return (
    <div className="hidden min-w-0 items-center gap-2 text-muted-foreground text-xs lg:flex">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex min-w-0 items-center gap-1">
            <FolderOpen className="size-3.5 shrink-0" />
            {folder.git ? (
              <>
                <GitBranch className="size-3.5 shrink-0" />
                <span className="truncate font-mono">{folder.git.branch}</span>
                {folder.git.dirtyFiles > 0 && (
                  <span className="text-amber-500">
                    ±{folder.git.dirtyFiles}
                  </span>
                )}
                {commit && (
                  <span className="truncate">
                    ·{" "}
                    {formatDistanceToNow(new Date(commit.date), {
                      addSuffix: true,
                    })}
                  </span>
                )}
              </>
            ) : (
              <span className="truncate">not a git repo</span>
            )}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-md text-[11px]">
          <p className="font-mono">{folder.path}</p>
          {folder.git?.remote && (
            <p className="font-mono">{folder.git.remote}</p>
          )}
          {commit && (
            <p>
              {commit.hash} {commit.subject}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
      <a
        href={`${editor.scheme}://file${folder.path}`}
        className="flex shrink-0 items-center gap-1 rounded-md border border-border/80 px-1.5 py-0.5 text-foreground/80 hover:bg-accent hover:text-foreground"
      >
        <Code2 className="size-3.5" />
        {editor.label}
      </a>
    </div>
  );
}
