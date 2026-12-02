import path from "node:path";
import { config as loadDotenv } from "dotenv";

// Load the repository-root .env for native development, then an optional
// package-local .env. In production variables are injected by the container
// runtime and these files simply do not exist.
loadDotenv({
  path: [path.resolve(process.cwd(), "../../.env"), path.resolve(process.cwd(), ".env")],
  quiet: true,
});
