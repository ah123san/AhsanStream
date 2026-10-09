import { spawnSync } from "node:child_process";
import { checkVersions } from "./versioning.mjs";
await checkVersions();
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const managedLinux = readExecutionProfile() === "managed-linux";

const recoveryKit = spawnSync(process.execPath, [
  fileURLToPath(new URL("./prepare-recovery-kit.mjs", import.meta.url)),
], { stdio: "inherit" });
if (recoveryKit.error) throw recoveryKit.error;
if (recoveryKit.status !== 0) process.exit(recoveryKit.status ?? 1);

const ownerGuide = spawnSync(process.execPath, [
  fileURLToPath(new URL("./prepare-owner-guide.mjs", import.meta.url)),
], { stdio: "inherit" });
if (ownerGuide.error) throw ownerGuide.error;
if (ownerGuide.status !== 0) process.exit(ownerGuide.status ?? 1);

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(managedLinux
  ? "../node_modules/vite/bin/vite.js"
  : "../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command,
  ...(!managedLinux && command === "dev" ? ["--port", "5173"] : []), ...args];
await import(cli.href);
