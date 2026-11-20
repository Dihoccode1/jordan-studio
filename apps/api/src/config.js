import dotenv from "dotenv";
import path from "node:path";
dotenv.config({
  path: path.resolve(import.meta.dirname, "../.env.local"),
  quiet: true,
});
dotenv.config({
  path: path.resolve(import.meta.dirname, "../.env"),
  quiet: true,
});
export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  production: process.env.NODE_ENV === "production",
  origins: (process.env.WEB_ORIGIN || "http://127.0.0.1:5173")
    .split(",")
    .map((x) => x.trim()),
  sessionDays: Number(process.env.SESSION_DAYS || 7),
};
