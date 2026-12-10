import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const viteBin = fileURLToPath(
  new URL("./node_modules/vite/bin/vite.js", import.meta.url),
);

// Every build runs in its own process. A second build in the same Node
// process (Rollup watch mode included) makes @originjs/vite-plugin-federation
// write a remoteEntry.js whose "./manifest" path is left unresolved, and Care
// FE then fails to enable the app.
function runBuild() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [viteBin, "build"], {
      stdio: "inherit",
    });
    child.on("exit", (code) => resolve(code === 0));
  });
}

// Build once, then serve dist/ on the fixed preview port. A busy port fails
// here, so npm reports it instead of the host loading the wrong server.
if (!(await runBuild())) process.exit(1);
const server = await preview();
server.printUrls();

let timer;
let building = false;
let queued = false;

async function rebuild() {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  console.log(
    (await runBuild())
      ? "Rebuilt. Reload Care FE to pick up the change."
      : "Build failed. The last good build may be gone until the next one passes.",
  );
  building = false;
  if (queued) {
    queued = false;
    void rebuild();
  }
}

const watchers = ["src", "public"].map((folder) =>
  watch(folder, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 250);
  }),
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    watchers.forEach((watcher) => watcher.close());
    server.httpServer.close();
    process.exit(0);
  });
}
