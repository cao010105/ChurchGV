import { describe, expect, it } from "vitest";
import { KeyedAsyncMutex } from "@/shared/infrastructure/async-mutex";
import {
  AppError,
  AuthenticationError,
  AuthorizationError,
  BusinessRuleError,
  NotFoundError,
} from "@/shared/domain/errors";
import { QuestionSelectionStrategyFactory } from "@/modules/exams/domain/selection-strategy";
import { ExamExportFactory } from "@/modules/exports/application/export-factory";

describe("Architecture Refactor – OOP Patterns, Error Hierarchy & Concurrency Mutex", () => {
  it("provides distinct HTTP status codes across AppError hierarchy", () => {
    expect(new AuthenticationError().statusCode).toBe(401);
    expect(new AuthorizationError("denied").statusCode).toBe(403);
    expect(new NotFoundError("missing").statusCode).toBe(404);
    expect(new BusinessRuleError("rule").statusCode).toBe(400);
    expect(new BusinessRuleError("rule")).toBeInstanceOf(AppError);
  });

  it("serializes concurrent writes for the same sheet key via KeyedAsyncMutex", async () => {
    const mutex = new KeyedAsyncMutex();
    const order: number[] = [];

    await Promise.all([
      mutex.runExclusive("Questions", async () => {
        await new Promise((r) => setTimeout(r, 25));
        order.push(1);
      }),
      mutex.runExclusive("Questions", async () => {
        order.push(2);
      }),
      mutex.runExclusive("Questions", async () => {
        order.push(3);
      }),
    ]);

    expect(order).toEqual([1, 2, 3]);
  });

  it("resolves Strategy and Factory implementations cleanly by mode/format", () => {
    expect(QuestionSelectionStrategyFactory.create("AUTO").mode).toBe("AUTO");
    expect(QuestionSelectionStrategyFactory.create("MANUAL").mode).toBe("MANUAL");
    expect(QuestionSelectionStrategyFactory.create("HYBRID").mode).toBe("HYBRID");

    const exportFactory = new ExamExportFactory();
    expect(exportFactory.getStrategy("DOCX").format).toBe("DOCX");
    expect(exportFactory.getStrategy("PDF").format).toBe("PDF");
  });
});

