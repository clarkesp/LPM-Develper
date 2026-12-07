import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { findRepoRoot } from "../database";

const run = promisify(execFile);

export type ProjectFolder = {
  path: string;
  editor: string;
  git: null | {
    branch: string;
    remote: string | null;
    dirtyFiles: number;
    lastCommit: { hash: string; date: string; subject: string } | null;
  };
};

/** LPM_PROJECT_ROOTS: colon-separated folders that contain one folder per project. */
export function projectRoots(): string[] {
  const raw = process.env.LPM_PROJECT_ROOTS || "";
  return raw
    .split(":")
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) =>
      r.startsWith("~")
        ? path.join(os.homedir(), r.slice(1))
        : path.resolve(findRepoRoot(), r),
    );
}

/** A project's folder is <root>/<project name>, the same convention the lpm CLI uses. */
export function findProjectFolder(projectName: string): string | null {
  if (
    !projectName ||
    projectName.includes("/") ||
    projectName.includes("\\") ||
    projectName.startsWith(".")
  )
    return null;
  for (const root of projectRoots()) {
    const candidate = path.join(root, projectName);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory())
      return candidate;
  }
  // The LPM repo itself, so LPM can track its own development.
  const repo = findRepoRoot();
  if (path.basename(repo) === projectName) return repo;
  return null;
}

async function git(dir: string, args: string[]): Promise<string | null> {
  try {
    const { stdout } = await run("git", ["-C", dir, ...args], {
      timeout: 3000,
    });
    return stdout.trim();
  } catch {
    return null;
  }
}

export async function describeFolder(dir: string): Promise<ProjectFolder> {
  const editor = process.env.LPM_EDITOR || "vscode";
  const inside = await git(dir, ["rev-parse", "--is-inside-work-tree"]);
  if (inside !== "true") return { path: dir, editor, git: null };
  const [branch, remote, status, log] = await Promise.all([
    git(dir, ["rev-parse", "--abbrev-ref", "HEAD"]),
    git(dir, ["remote", "get-url", "origin"]),
    git(dir, ["status", "--porcelain"]),
    git(dir, ["log", "-1", "--format=%h%x09%cI%x09%s"]),
  ]);
  const [hash, date, ...subject] = (log || "").split("\t");
  return {
    path: dir,
    editor,
    git: {
      branch: branch || "HEAD",
      // Strip credentials some remotes embed (https://user:token@host/...).
      remote: remote ? remote.replace(/\/\/[^@/]+@/, "//") : null,
      dirtyFiles: status ? status.split("\n").filter(Boolean).length : 0,
      lastCommit:
        hash && date ? { hash, date, subject: subject.join("\t") } : null,
    },
  };
}
