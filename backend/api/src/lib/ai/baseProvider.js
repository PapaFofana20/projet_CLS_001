// Erreurs IA standardisées pour Classora
export class AiProviderError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiProviderError";
    this.status = options.status ?? 400;
    this.code = options.code ?? "BAD_REQUEST";
    this.retryable = options.retryable ?? false;
    this.provider = options.provider;
  }
}

export class AiUnavailableError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export class AiAbortedError extends Error {
  constructor() {
    super("Requête IA annulée");
    this.name = "AiAbortedError";
  }
}

export class AiAuthenticationError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiAuthenticationError";
    this.status = options.status ?? 401;
    this.code = options.code ?? "invalid_api_key";
  }
}

export class AiRateLimitError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiRateLimitError";
    this.status = options.status ?? 429;
    this.code = options.code ?? "rate_limit_exceeded";
  }
}

export class AiModelNotFoundError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiModelNotFoundError";
    this.status = options.status ?? 404;
    this.code = options.code ?? "model_not_found";
  }
}

export class AiTimeoutError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "AiTimeoutError";
    this.status = options.status ?? 504;
    this.code = options.code ?? "timeout";
  }
}