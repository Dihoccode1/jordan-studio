import { ZodError } from "zod";
export class AppError extends Error {
  constructor(status, message, code = "REQUEST_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function assert(condition, message, status = 400, code) {
  if (!condition) throw new AppError(status, message, code);
}
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError)
    return res
      .status(400)
      .json({
        error: {
          code: "VALIDATION_ERROR",
          message: err.issues
            .map((x) => `${x.path.join(".")}: ${x.message}`)
            .join("; "),
        },
      });
  if (err.code === "23505")
    return res
      .status(409)
      .json({
        error: {
          code: "CONFLICT",
          message: "Mã hoặc thông tin này đã tồn tại.",
        },
      });
  if (err.code === "23503")
    return res
      .status(409)
      .json({
        error: {
          code: "REFERENCE_CONFLICT",
          message: "Dữ liệu đang được sử dụng hoặc không tồn tại.",
        },
      });
  if (err.code === "22P02")
    return res
      .status(400)
      .json({
        error: { code: "INVALID_ID", message: "Mã dữ liệu không hợp lệ." },
      });
  const status = err.status || (err.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) console.error(err);
  res
    .status(status)
    .json({
      error: {
        code: err.code || "INTERNAL_ERROR",
        message:
          status >= 500
            ? "Không thể xử lý yêu cầu. Vui lòng thử lại."
            : err.message,
      },
    });
}
