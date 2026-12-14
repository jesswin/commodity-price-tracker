/**
 * Local development Postgres (real Postgres binaries from npm; no Docker/Homebrew needed).
 * Data lives in ./.data/postgres. Production uses Neon/Supabase via DATABASE_URL instead.
 */
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const dataDir = "./.data/postgres";
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 54329,
  persistent: true,
  onLog: () => {},
});

if (!existsSync(`${dataDir}/PG_VERSION`)) {
  console.log("Initialising local Postgres cluster…");
  await pg.initialise();
}
await pg.start();
console.log("Local Postgres ready on postgres://postgres:postgres@127.0.0.1:54329/postgres (Ctrl+C to stop)");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
