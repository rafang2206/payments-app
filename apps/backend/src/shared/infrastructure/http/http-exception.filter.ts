import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { STATUS_CODES } from 'node:http';

/** The body of every error the API returns. */
export interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  [extra: string]: unknown;
}

/** `Too Many Requests` → `TOO_MANY_REQUESTS`. */
const codeFor = (status: number) =>
  (STATUS_CODES[status] ?? 'Error').toUpperCase().replace(/[^A-Z]+/g, '_');

const isErrorBody = (body: unknown): body is ErrorBody =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as ErrorBody).code === 'string';

/**
 * Gives every error the same shape, `{ statusCode, code, message }`, and
 * never a stack trace:
 * - errors that already have it (domain errors, validation) pass unchanged;
 * - other HTTP errors (unknown route, 429, payload too large) get a code
 *   derived from their status;
 * - anything else is a generic 500, logged with its stack on the server.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();
    const body = this.toBody(exception);
    httpAdapter.reply(response, body, body.statusCode);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      if (isErrorBody(response)) {
        return response;
      }
      return {
        statusCode: status,
        code: codeFor(status),
        message: exception.message,
      };
    }

    // Body-parser errors (payload too large, malformed JSON) carry a status.
    const status = (exception as { status?: unknown } | null)?.status;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return {
        statusCode: status,
        code: codeFor(status),
        message: STATUS_CODES[status] ?? 'Bad request',
      };
    }

    // The stack names code locations, not request values.
    this.logger.error(
      'Unhandled error',
      exception instanceof Error ? exception.stack : String(exception),
    );
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred',
    };
  }
}
