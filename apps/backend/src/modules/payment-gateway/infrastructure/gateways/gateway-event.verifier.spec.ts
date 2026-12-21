import { signedTransactionEvent } from '../../../../../test/fixtures/payment-events';
import { gatewayConfig } from '../../../../../test/fixtures/payment-gateway';
import { DomainError } from '../../../../shared/domain/domain-error';
import { Result } from '../../../../shared/domain/result';
import { GatewayEventVerifier } from './gateway-event.verifier';

const transaction = {
  id: '1234-1610641025-49201',
  reference: 'TX-0001',
  status: 'APPROVED',
  amount_in_cents: 4490000,
  status_message: 'Aprobada',
};

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => 'ok', fail: (error) => error.code });

describe('GatewayEventVerifier', () => {
  const verifier = new GatewayEventVerifier(gatewayConfig);

  it('reads a correctly signed transaction event', () => {
    const event = signedTransactionEvent(transaction);

    expect(
      verifier.verify(event, event.signature.checksum.toUpperCase()),
    ).toEqual({
      ok: true,
      value: {
        type: 'transaction.updated',
        transaction: {
          id: transaction.id,
          reference: 'TX-0001',
          status: 'APPROVED',
          statusMessage: 'Aprobada',
          amountInCents: 4490000,
        },
      },
    });
  });

  it('accepts an event without the checksum header', () => {
    const { status_message: _omitted, ...withoutMessage } = transaction;

    expect(
      verifier.verify(signedTransactionEvent(withoutMessage), undefined),
    ).toMatchObject({
      ok: true,
      value: { transaction: { statusMessage: null } },
    });
  });

  it.each([
    [
      'another secret',
      signedTransactionEvent(transaction, { secret: 'test_events_other' }),
    ],
    [
      'a changed status',
      (() => {
        const event = signedTransactionEvent(transaction);
        event.data.transaction.status = 'DECLINED';
        return event;
      })(),
    ],
    [
      'a changed amount',
      (() => {
        const event = signedTransactionEvent(transaction);
        event.data.transaction.amount_in_cents = 100;
        return event;
      })(),
    ],
  ])('rejects %s with INVALID_EVENT_SIGNATURE', (_, event) => {
    expect(code(verifier.verify(event, undefined))).toBe(
      'INVALID_EVENT_SIGNATURE',
    );
  });

  it('rejects a header checksum that does not match', () => {
    const event = signedTransactionEvent(transaction);

    expect(code(verifier.verify(event, 'a'.repeat(64)))).toBe(
      'INVALID_EVENT_SIGNATURE',
    );
  });

  it.each([
    ['no envelope', { hello: 'world' }],
    ['not an object', 'text'],
    [
      'a signed property that is missing',
      {
        ...signedTransactionEvent(transaction),
        signature: {
          properties: ['transaction.nope'],
          checksum: 'a'.repeat(64),
        },
      },
    ],
  ])('rejects %s with INVALID_EVENT', (_, body) => {
    expect(code(verifier.verify(body, undefined))).toBe('INVALID_EVENT');
  });

  it('rejects a signed transaction event with an unknown status', () => {
    const event = signedTransactionEvent({ ...transaction, status: 'HELD' });

    expect(code(verifier.verify(event, undefined))).toBe('INVALID_EVENT');
  });

  it('acknowledges other signed events as ignored', () => {
    const event = {
      ...signedTransactionEvent(transaction),
      event: 'nequi_token.updated',
    };

    expect(verifier.verify(event, undefined)).toEqual({
      ok: true,
      value: { type: 'ignored', name: 'nequi_token.updated' },
    });
  });
});
