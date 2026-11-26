import path from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../client.js";
import { databaseUrl } from "../env.js";

async function main() {
  const handle = createDb(databaseUrl(), { max: 1 });
  try {
    await migrate(handle.db, { migrationsFolder: path.join(__dirname, "../../drizzle") });
    console.log("Migrations applied.");
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
