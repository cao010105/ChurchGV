// =============================================================================
// SHARED DOMAIN ERROR HIERARCHY (OOP / Clean Architecture)
// Replaces overloading AuthorizationError for 400/404 business errors
// =============================================================================

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "APP_ERROR") {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class AuthenticationError extends AppError {
  constructor(
    message = "Bạn cần đăng nhập để thực hiện thao tác này.",
    code = "UNAUTHENTICATED"
  ) {
    super(message, 401, code);
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string, statusCode = 403, code = "FORBIDDEN") {
    super(message, statusCode, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, code = "NOT_FOUND") {
    super(message, 404, code);
  }
}

export class BusinessRuleError extends AppError {
  constructor(message: string, code = "BUSINESS_RULE_VIOLATION") {
    super(message, 400, code);
  }
}

