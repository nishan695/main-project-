import 'dotenv/config';
import { defineConfig } from "prisma/config";

export default defineConfig({
  // Path to the Prisma schema file
  schema: "prisma/schema.prisma",

  // Migrations location (Prisma 7 uses `path`)
  migrations: {
    path: "prisma/migrations",
  },

  // Datasource URL read from the environment at runtime
  datasource: {
    url: process.env.DATABASE_URL!,
  },
});
