import { readFile } from "node:fs/promises";
function localWorkbook(server) {
  server.middlewares.use("/local-workbook", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const address = req.socket.remoteAddress;
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address) ||
      !/^(127\.0\.0\.1|localhost):[0-9]+$/.test(req.headers.host) ||
      req.headers["sec-fetch-site"] !== "same-origin" ||
      req.headers["x-jobflow"] !== "local" ||
      req.method !== "GET"
    ) {
      res.writeHead(403).end();
      return;
    }
    try {
      const data = await readFile("Job tracker.xlsx");
      res
        .writeHead(200, {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        })
        .end(data);
    } catch (e) {
      res.writeHead(e.code === "ENOENT" ? 404 : 500).end();
    }
  });
}
import { loadEnv } from "vite";
export default ({ mode }) => {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = loadEnv(
    mode,
    process.cwd(),
  );
  if (
    (url || key) &&
    (!url?.startsWith("https://") || !key?.startsWith("sb_publishable_"))
  )
    throw Error(
      "Set both the HTTPS project URL and a Supabase publishable key.",
    );
  return {
    plugins: [
      {
        name: "local-workbook",
        configureServer: localWorkbook,
        configurePreviewServer: localWorkbook,
      },
    ],
    build: { target: "es2022" },
    server: {
      fs: {
        deny: [
          "**/*.private.html",
          "**/*.xlsx",
          "**/*.pdf",
          "**/*.doc*",
          "**/.env*",
          "**/.git/**",
        ],
      },
    },
  };
};
