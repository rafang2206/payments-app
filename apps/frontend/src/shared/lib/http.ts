import { env } from '#/shared/config'

/** A failed call to the backend, with the API's stable error code. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const isErrorBody = (
  body: unknown,
): body is { code: string; message: string } =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as { code?: unknown }).code === 'string' &&
  typeof (body as { message?: unknown }).message === 'string'

/**
 * The API URL for `path`, keeping any path of the base URL: with
 * `https://shop.test/api`, `/products` is `https://shop.test/api/products`
 * (`new URL('/products', base)` would drop the `/api`).
 */
export function apiUrl(path: string): string {
  return joinUrl(env.apiUrl, path)
}

/** `base` + `path`, with exactly one slash between them. */
export function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

/**
 * Calls the backend and returns its JSON body. Every failure becomes an
 * `ApiError`: `NETWORK_ERROR` when the API cannot be reached, the API's own
 * code for an error answer, and `INVALID_RESPONSE` for a body that is not
 * JSON.
 */
export async function apiRequest(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
    })
  } catch {
    throw new ApiError('NETWORK_ERROR', 'The API could not be reached')
  }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      'The API answered with an unreadable body',
      response.status,
    )
  }

  if (!response.ok) {
    throw isErrorBody(body)
      ? new ApiError(body.code, body.message, response.status)
      : new ApiError(
          'HTTP_ERROR',
          'The API answered with an error',
          response.status,
        )
  }
  return body
}
