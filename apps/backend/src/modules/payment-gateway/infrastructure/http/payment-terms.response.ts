import {
  AcceptanceToken,
  AcceptanceTokens,
} from '../../domain/payment-gateway.port';

/** A contract to accept: the token sent with the payment and its text. */
export class PaymentTermResponse {
  /** Sent back with the payment once the buyer accepts the contract. */
  token: string;
  /** Link to the contract's text, to show next to its checkbox. */
  permalink: string;

  static from(term: AcceptanceToken): PaymentTermResponse {
    return Object.assign(new PaymentTermResponse(), {
      token: term.token,
      permalink: term.permalink,
    });
  }
}

/** The gateway's contracts, as the API returns them. */
export class PaymentTermsResponse {
  /** The gateway's end-user policy: `acceptanceToken` of the payment. */
  endUserPolicy: PaymentTermResponse;
  /** Personal data processing: `personalDataAuthToken` of the payment. */
  personalDataAuth: PaymentTermResponse;

  static from(terms: AcceptanceTokens): PaymentTermsResponse {
    return Object.assign(new PaymentTermsResponse(), {
      endUserPolicy: PaymentTermResponse.from(terms.endUserPolicy),
      personalDataAuth: PaymentTermResponse.from(terms.personalDataAuth),
    });
  }
}
