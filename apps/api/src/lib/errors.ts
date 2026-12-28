export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly messageEn: string;
  public readonly messageHi: string;

  constructor(statusCode: number, code: string, messageEn: string, messageHi: string) {
    super(messageEn);
    this.statusCode = statusCode;
    this.code = code;
    this.messageEn = messageEn;
    this.messageHi = messageHi;
  }
}

export function formatError(err: ApiError, requestId: string) {
  return {
    error: {
      code: err.code,
      messageEn: err.messageEn,
      messageHi: err.messageHi,
      requestId,
    },
  };
}
