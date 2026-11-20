import crypto from "node:crypto";
import { pool, one } from "../db.js";
import { assert } from "../lib/errors.js";
export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
export async function auth(req, res, next) {
  const token = req.cookies.jordan_session;
  assert(token, "Bạn cần đăng nhập.", 401);
  const user = await one(
    pool,
    "SELECT u.id,u.email,u.name,u.phone,u.address,u.role,u.must_change_password,u.locked FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
    [hashToken(token)],
  );
  assert(
    user && !user.locked,
    "Phiên đăng nhập đã hết hạn hoặc tài khoản bị khóa.",
    401,
  );
  req.user = user;
  next();
}
export function admin(req, res, next) {
  assert(req.user.role === "ADMIN", "Bạn không có quyền quản trị.", 403);
  next();
}
export function passwordReady(req, res, next) {
  assert(
    !req.user.must_change_password,
    "Hãy đổi mật khẩu trước khi thực hiện thao tác này.",
    403,
    "PASSWORD_CHANGE_REQUIRED",
  );
  next();
}
