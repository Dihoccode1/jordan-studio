import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";
import { expireOrders } from "./modules/orders/service.js";
if (!config.databaseUrl)
  throw new Error("DATABASE_URL is required. See apps/api/.env.example");
await pool.query("SELECT 1");
await expireOrders();
const server = app.listen(config.port, () =>
  console.log(`Jordan API http://127.0.0.1:${config.port}`),
);
const cleanup = setInterval(
  () =>
    expireOrders().catch((e) => console.error("Expiration worker:", e.message)),
  30000,
);
cleanup.unref();
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    clearInterval(cleanup);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
