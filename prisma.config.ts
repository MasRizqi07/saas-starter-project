import "dotenv/config";
import { defineConfig } from "prisma/config";

const migrationUrl =
  process.env["POSTGRES_URL_NON_POOLING"] ??
  process.env["DATABASE_URL"] ??
  process.env["POSTGRES_PRISMA_URL"] ??
  "";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationUrl,
  },
});
