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
