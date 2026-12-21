import { Inject, Injectable, Logger } from '@nestjs/common';
import { ExternalServiceError } from '../../../../shared/domain/domain-error';
import { fail, fromPromise, Result } from '../../../../shared/domain/result';
import { AppConfig } from '../../../../shared/infrastructure/config/app-config.service';
import {
  paymentGatewayInvalidResponse,
  paymentGatewayNotFound,
  paymentGatewayRejected,
  paymentGatewayTimeout,
  paymentGatewayUnavailable,
} from '../../domain/payment-gateway.errors';

/** Injection token of the `fetch` implementation, replaced in tests. */
export const FETCH = Symbol('Fetch');
export type Fetch = typeof fetch;

export interface GatewayRequest {
  /** Name of the call for the logs, e.g. `createTransaction`. */
  operation: string;
  method: 'GET' | 'POST';
  /** Path after the base URL, e.g. `/transactions`. */
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
}

interface GatewayErrorBody {
  error?: { type?: unknown; messages?: unknown };
}

// `fetch` rejects with a DOMException named `TimeoutError` when the signal
// fires; it is matched by name because DOMException is not always an `Error`.
const isTimeout = (cause: unknown) => {
  const name = (cause as { name?: unknown } | null)?.name;
  return name === 'TimeoutError' || name === 'AbortError';
};

/**
 * Sends JSON requests to the gateway with a timeout, and turns every failure
 * into an `ExternalServiceError`. Its logs carry the operation, the status
 * and the gateway's error type: never headers, bodies, keys or card tokens.
 */
@Injectable()
export class GatewayHttpClient {
  private readonly logger = new Logger('PaymentGateway');
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    config: AppConfig,
    @Inject(FETCH) private readonly fetchFn: Fetch,
  ) {
    const { apiUrl, timeoutMs } = config.paymentGateway;
    this.baseUrl = apiUrl.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
  }

  async send(
    request: GatewayRequest,
  ): Promise<Result<unknown, ExternalServiceError>> {
    const { operation, method, path, headers, body } = request;
    const sent = await fromPromise(
      this.fetchFn(`${this.baseUrl}${path}`, {
        method,
        headers: {
          accept: 'application/json',
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      }),
      (cause) => {
        const error = isTimeout(cause)
          ? paymentGatewayTimeout()
          : paymentGatewayUnavailable();
        this.logger.warn(`${operation} failed: ${error.code}`);
        return error;
      },
    );

    return sent.flatMapAsync(async (response) => {
      const parsed = await fromPromise(
        response.json() as Promise<unknown>,
        () => paymentGatewayInvalidResponse(),
      );
      if (response.ok) {
        if (!parsed.ok) {
          this.logger.warn(`${operation} failed: body is not JSON`);
        }
        return parsed;
      }
      const errorBody = parsed.match({
        ok: (value) => value as GatewayErrorBody,
        fail: () => ({}) as GatewayErrorBody,
      });
      return fail(this.toError(operation, response.status, errorBody));
    });
  }

  private toError(
    operation: string,
    status: number,
    { error }: GatewayErrorBody,
  ): ExternalServiceError {
    const type =
      typeof error?.type === 'string' ? error.type : `HTTP_${status}`;
    // Field names help to find a wrong request; their messages may echo the
    // values sent, so they are left out.
    const fields =
      error?.messages && typeof error.messages === 'object'
        ? ` (${Object.keys(error.messages).join(', ')})`
        : '';
    this.logger.warn(`${operation} failed: HTTP ${status} ${type}${fields}`);

    if (status === 404) return paymentGatewayNotFound();
    if (status >= 400 && status < 500) return paymentGatewayRejected(type);
    return paymentGatewayUnavailable();
  }
}
