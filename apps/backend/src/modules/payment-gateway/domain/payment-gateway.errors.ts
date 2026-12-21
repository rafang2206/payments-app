import {
  ExternalServiceError,
  ValidationError,
} from '../../../shared/domain/domain-error';

export function paymentGatewayTimeout(): ExternalServiceError {
  return new ExternalServiceError(
    'PAYMENT_GATEWAY_TIMEOUT',
    'The payment gateway did not answer in time',
  );
}

export function paymentGatewayUnavailable(): ExternalServiceError {
  return new ExternalServiceError(
    'PAYMENT_GATEWAY_UNAVAILABLE',
    'The payment gateway could not be reached or failed',
  );
}

/**
 * Code of a request the gateway refused (4xx): it created nothing, so the
 * payment can be sent again.
 */
export const PAYMENT_GATEWAY_REJECTED = 'PAYMENT_GATEWAY_REJECTED';

/** The gateway refused the request (4xx). `type` is the gateway's error type. */
export function paymentGatewayRejected(type: string): ExternalServiceError {
  return new ExternalServiceError(
    PAYMENT_GATEWAY_REJECTED,
    `The payment gateway rejected the request: ${type}`,
  );
}

export function paymentGatewayNotFound(): ExternalServiceError {
  return new ExternalServiceError(
    'PAYMENT_GATEWAY_NOT_FOUND',
    'The payment gateway does not know the requested resource',
  );
}

export function paymentGatewayInvalidResponse(): ExternalServiceError {
  return new ExternalServiceError(
    'PAYMENT_GATEWAY_INVALID_RESPONSE',
    'The payment gateway answered with an unexpected body',
  );
}

export function invalidPaymentEvent(): ValidationError {
  return new ValidationError(
    'INVALID_EVENT',
    'The event does not have the expected shape',
  );
}

export function invalidPaymentEventSignature(): ValidationError {
  return new ValidationError(
    'INVALID_EVENT_SIGNATURE',
    'The event checksum does not match',
  );
}
