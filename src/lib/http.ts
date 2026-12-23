import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/shared/domain/errors";
import { AiServiceError } from "@/modules/ai-core/domain/errors";

export function handleApiError(err: unknown) {
  if (err instanceof AiServiceError) {
    return NextResponse.json(
      {
        error: err.details.message,
        code: err.details.code,
        aiError: err.details,
      },
      { status: err.details.httpStatus ?? 500 }
    );
  }
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Dữ liệu đầu vào không hợp lệ.",
        code: "VALIDATION_ERROR",
        details: err.errors.map((e) => ({
          path: e.path.join("."),
          message: e.message,
        })),
      },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    if (process.env.NODE_ENV !== "test") {
      console.error("[API_ERROR]", err);
    }
    return NextResponse.json(
      { error: err.message, code: "BAD_REQUEST" },
      { status: 400 }
    );
  }
  return NextResponse.json(
    { error: "Đã xảy ra lỗi hệ thống.", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}

