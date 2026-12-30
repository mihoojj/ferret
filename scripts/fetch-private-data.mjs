#!/usr/bin/env node
/**
 * Fetches private curated slices (and optional registry) during Vercel/CI builds
 * when FERRET_DATA_REPO is configured.
 *
 * Open-source contributors cloning mihoojj/ferret without private env vars
 * seamlessly fall back to the local demo slices in apps/web/data/slices/.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const targetSlicesDir = path.join(repoRoot, "apps/web/data/slices");

const GITHUB_KNOWN_HOSTS = [
  "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl",
  "github.com ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABBBEmKSENjQEezOmxkZMy7opKgwFB9nkt5YRrYMjNuG5N87uRgg6CLrbo5wAdT/y6v0mKV0U2w0WZ2YB/++Tpockg=",
].join("\n") + "\n";

function syncSlicesDirectory(sourceSlicesDir) {
  if (!existsSync(sourceSlicesDir)) {
    throw new Error(`Private data repo is missing slices/ directory at ${sourceSlicesDir}`);
  }
  const files = readdirSync(sourceSlicesDir).filter((f) => f.endsWith(".json"));
  if (files.length < 5) {
    throw new Error(`Private data slices/ looks incomplete (${files.length} JSON files)`);
  }

  mkdirSync(targetSlicesDir, { recursive: true });
  for (const existing of readdirSync(targetSlicesDir)) {
    if (existing.endsWith(".json")) {
      unlinkSync(path.join(targetSlicesDir, existing));
    }
  }
  for (const file of files) {
    cpSync(path.join(sourceSlicesDir, file), path.join(targetSlicesDir, file));
  }
  console.log(`[ferret:data] Hydrated ${files.length} private slices into apps/web/data/slices/`);
}

function main() {
  const localDataDir = process.env.FERRET_DATA_DIR?.trim();
  if (localDataDir) {
    syncSlicesDirectory(path.join(path.resolve(localDataDir), "slices"));
    return;
  }

  const repo = process.env.FERRET_DATA_REPO?.trim();
  const deployKeyB64 = process.env.FERRET_DATA_DEPLOY_KEY?.trim();
  const token = process.env.FERRET_DATA_TOKEN?.trim();

  if (!repo || (!deployKeyB64 && !token)) {
    console.log(
      "[ferret:data] FERRET_DATA_REPO not configured; building with open-source demo slices in apps/web/data/slices/",
    );
    return;
  }

  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo)) {
    throw new Error(`Invalid FERRET_DATA_REPO format: ${repo}`);
  }

  const workDir = mkdtempSync(path.join(tmpdir(), "ferret-data-"));
  const cloneDir = path.join(workDir, "repo");

  try {
    if (deployKeyB64) {
      const keyFile = path.join(workDir, "deploy_key");
      const knownHostsFile = path.join(workDir, "known_hosts");
      const rawKey = Buffer.from(deployKeyB64, "base64").toString("utf8");
      writeFileSync(keyFile, rawKey.endsWith("\n") ? rawKey : `${rawKey}\n`, { mode: 0o600 });
      try {
        chmodSync(keyFile, 0o600);
      } catch {
        // Windows chmod is a no-op
      }
      writeFileSync(knownHostsFile, GITHUB_KNOWN_HOSTS, { mode: 0o600 });

      const sshCmd = `ssh -i "${keyFile}" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="${knownHostsFile}"`;
      execFileSync(
        "git",
        ["clone", "--depth", "1", "--single-branch", `git@github.com:${repo}.git`, cloneDir],
        {
          stdio: "pipe",
          env: { ...process.env, GIT_SSH_COMMAND: sshCmd, GIT_TERMINAL_PROMPT: "0" },
        },
      );
    } else {
      execFileSync(
        "git",
        [
          "clone",
          "--depth",
          "1",
          "--single-branch",
          `https://x-access-token:${token}@github.com/${repo}.git`,
          cloneDir,
        ],
        {
          stdio: "pipe",
          env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
        },
      );
    }

    syncSlicesDirectory(path.join(cloneDir, "slices"));
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (err) {
  console.error("[ferret:data] Failed to hydrate private data:", err instanceof Error ? err.message : err);
  process.exit(1);
}
