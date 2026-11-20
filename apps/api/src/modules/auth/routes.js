import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { pool, transaction, one } from "../../db.js";
import { config } from "../../config.js";
import { assert } from "../../lib/errors.js";
import { auth, hashToken } from "../../middleware/auth.js";
export const authRouter = Router();
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((x) => x.toLowerCase().trim()),
  password: z.string().min(8).max(128),
});
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Quá nhiều lần thử. Vui lòng thử lại sau." } },
});
async function session(res, user) {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+$3*interval '1 day')",
    [hashToken(token), user.id, config.sessionDays],
  );
  res.cookie("jordan_session", token, {
    httpOnly: true,
    secure: config.production,
    sameSite: config.production ? "none" : "lax",
    maxAge: config.sessionDays * 86400000,
    path: "/api",
  });
  const { password_hash, ...safe } = user;
  return safe;
}
authRouter.post("/register", limiter, async (req, res) => {
  const input = credentials
    .extend({
      name: z.string().trim().min(2).max(100),
      phone: z.string().regex(/^0\d{9}$/),
    })
    .parse(req.body);
  const user = await one(
    pool,
    "INSERT INTO users(email,name,phone,password_hash) VALUES($1,$2,$3,$4) RETURNING id,email,name,phone,role,must_change_password",
    [
      input.email,
      input.name,
      input.phone,
      await bcrypt.hash(input.password, 12),
    ],
  );
  res.status(201).json(await session(res, user));
});
authRouter.post("/login", limiter, async (req, res) => {
  const input = credentials.parse(req.body);
  const user = await one(pool, "SELECT * FROM users WHERE email=$1", [
    input.email,
  ]);
  const fallback =
    "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";
  const valid = await bcrypt.compare(
    input.password,
    user?.password_hash || fallback,
  );
  assert(
    user && valid && !user.locked,
    "Email hoặc mật khẩu không chính xác, hoặc tài khoản đã bị khóa.",
    401,
  );
  res.json(await session(res, user));
});
authRouter.get("/me", auth, (req, res) => res.json(req.user));
authRouter.post("/logout", async (req, res) => {
  if (req.cookies.jordan_session)
    await pool.query("DELETE FROM sessions WHERE token_hash=$1", [
      hashToken(req.cookies.jordan_session),
    ]);
  res.clearCookie("jordan_session", {
    path: "/api",
    secure: config.production,
    sameSite: config.production ? "none" : "lax",
  });
  res.json({ ok: true });
});
authRouter.patch("/profile", auth, async (req, res) => {
  const input = z
    .object({
      name: z.string().trim().min(2).max(100),
      phone: z.string().regex(/^0\d{9}$/),
      address: z.record(z.string(), z.string().max(300)).optional(),
    })
    .parse(req.body);
  res.json(
    await one(
      pool,
      "UPDATE users SET name=$1,phone=$2,address=COALESCE($3,address) WHERE id=$4 RETURNING id,name,email,phone,address,role,must_change_password",
      [
        input.name,
        input.phone,
        input.address ? JSON.stringify(input.address) : null,
        req.user.id,
      ],
    ),
  );
});
authRouter.post("/password", auth, async (req, res) => {
  const input = z
    .object({
      current_password: z.string().max(128),
      new_password: z.string().min(8).max(128),
    })
    .parse(req.body);
  const u = await one(pool, "SELECT password_hash FROM users WHERE id=$1", [
    req.user.id,
  ]);
  assert(
    await bcrypt.compare(input.current_password, u.password_hash),
    "Mật khẩu hiện tại không đúng.",
  );
  await transaction(async (c) => {
    await c.query(
      "UPDATE users SET password_hash=$1,must_change_password=false WHERE id=$2",
      [await bcrypt.hash(input.new_password, 12), req.user.id],
    );
    await c.query("DELETE FROM sessions WHERE user_id=$1", [req.user.id]);
  });
  res.json({ ok: true, message: "Đã đổi mật khẩu. Vui lòng đăng nhập lại." });
});
