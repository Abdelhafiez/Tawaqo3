/** Local docker-compose database, used only outside production when DATABASE_URL is unset. */
export const LOCAL_DATABASE_URL = "postgres://tawaqo3:tawaqo3@localhost:5433/tawaqo3";

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production");
  return LOCAL_DATABASE_URL;
}
