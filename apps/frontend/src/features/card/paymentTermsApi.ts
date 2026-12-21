import { ApiError, apiRequest } from '#/shared/lib/http'

/** A contract the customer must accept, with the link to read it. */
export interface Contract {
  token: string
  permalink: string
}

export interface AcceptanceContracts {
  /** End-user policy. */
  acceptance: Contract
  /** Authorization to process personal data. */
  personalData: Contract
}

const contractFrom = (value: unknown): Contract => {
  const { token, permalink } = (value ?? {}) as Record<string, unknown>
  if (
    typeof token !== 'string' ||
    token === '' ||
    typeof permalink !== 'string' ||
    !/^https:\/\//.test(permalink)
  ) {
    throw new ApiError('INVALID_RESPONSE', 'Unexpected payment terms response')
  }
  return { token, permalink }
}

/**
 * `GET /payment-terms`: the gateway's contracts, which the customer accepts
 * before paying. The backend asks the gateway for them, because the gateway
 * does not allow that call from the browser.
 */
export async function fetchAcceptanceContracts(): Promise<AcceptanceContracts> {
  const body = (await apiRequest('/payment-terms')) as Record<
    string,
    unknown
  > | null
  return {
    acceptance: contractFrom(body?.endUserPolicy),
    personalData: contractFrom(body?.personalDataAuth),
  }
}
