/**
 * HemoCare Frontend Dev Launcher
 *
 * Ensures React Dev Server runs cleanly on port 3000 (or FRONTEND_PORT) even when
 * root .env sets PORT=5000 for the backend Express/Socket.IO server.
 */

const path = require("path");
const { spawn } = require("child_process");

const targetPort =
  process.env.FRONTEND_PORT ||
  (process.env.PORT && process.env.PORT !== "5000" ? process.env.PORT : "3000");

const reactStartScript = require.resolve("react-scripts/scripts/start");

const child = spawn(process.execPath, [reactStartScript], {
  stdio: "inherit",
  cwd: path.resolve(__dirname, ".."),
  env: {
    ...process.env,
    PORT: String(targetPort),
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
