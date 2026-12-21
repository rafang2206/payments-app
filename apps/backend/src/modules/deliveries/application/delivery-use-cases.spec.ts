import { deliveryProps, IDS } from '../../../../test/fixtures/entities';
import {
  DomainError,
  UnexpectedError,
} from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Delivery } from '../domain/delivery';
import { DeliveryRepository } from '../domain/delivery.repository';
import { GetDeliveryUseCase } from './get-delivery.use-case';
import { UpdateDeliveryAddressUseCase } from './update-delivery-address.use-case';

const NOW = new Date('2026-01-15T11:00:00.000Z');
const pending = Delivery.restore(deliveryProps());

const repository = (
  overrides: Partial<jest.Mocked<DeliveryRepository>> = {},
): jest.Mocked<DeliveryRepository> => ({
  findById: jest.fn().mockResolvedValue(ok(pending)),
  updateAddressIfPending: jest.fn().mockResolvedValue(ok(true)),
  ...overrides,
});

const code = (result: Result<unknown, DomainError>) =>
  result.match({ ok: () => '', fail: (error) => error.code });

describe('GetDeliveryUseCase', () => {
  it('returns the delivery', async () => {
    await expect(
      new GetDeliveryUseCase(repository()).execute(IDS.delivery),
    ).resolves.toEqual(ok(pending));
  });

  it('fails with DELIVERY_NOT_FOUND when there is none', async () => {
    const result = await new GetDeliveryUseCase(
      repository({ findById: jest.fn().mockResolvedValue(ok(null)) }),
    ).execute(IDS.delivery);

    expect(code(result)).toBe('DELIVERY_NOT_FOUND');
  });
});

describe('UpdateDeliveryAddressUseCase', () => {
  const update = (deliveries: DeliveryRepository) =>
    new UpdateDeliveryAddressUseCase(deliveries, { now: () => NOW });

  it('saves and returns the corrected delivery', async () => {
    const updateAddressIfPending = jest.fn().mockResolvedValue(ok(true));

    const result = await update(repository({ updateAddressIfPending })).execute(
      IDS.delivery,
      { address: 'Carrera 7 # 71-21' },
    );

    expect(result).toMatchObject({
      ok: true,
      value: { address: 'Carrera 7 # 71-21', updatedAt: NOW },
    });
    expect(updateAddressIfPending).toHaveBeenCalledWith(
      expect.objectContaining({ address: 'Carrera 7 # 71-21' }),
    );
  });

  it('fails with DELIVERY_NOT_FOUND without saving', async () => {
    const updateAddressIfPending = jest.fn();

    const result = await update(
      repository({
        findById: jest.fn().mockResolvedValue(ok(null)),
        updateAddressIfPending,
      }),
    ).execute(IDS.delivery, { city: 'Cali' });

    expect(code(result)).toBe('DELIVERY_NOT_FOUND');
    expect(updateAddressIfPending).not.toHaveBeenCalled();
  });

  it('fails with DELIVERY_NOT_EDITABLE for a finished delivery, without saving', async () => {
    const updateAddressIfPending = jest.fn();

    const result = await update(
      repository({
        findById: jest
          .fn()
          .mockResolvedValue(
            ok(Delivery.restore(deliveryProps({ status: 'ASSIGNED' }))),
          ),
        updateAddressIfPending,
      }),
    ).execute(IDS.delivery, { city: 'Cali' });

    expect(code(result)).toBe('DELIVERY_NOT_EDITABLE');
    expect(updateAddressIfPending).not.toHaveBeenCalled();
  });

  it('fails with DELIVERY_NOT_EDITABLE when the payment ended meanwhile', async () => {
    const result = await update(
      repository({
        updateAddressIfPending: jest.fn().mockResolvedValue(ok(false)),
      }),
    ).execute(IDS.delivery, { city: 'Cali' });

    expect(code(result)).toBe('DELIVERY_NOT_EDITABLE');
  });

  it('fails with a validation error for an invalid field', async () => {
    const result = await update(repository()).execute(IDS.delivery, {
      region: '',
    });

    expect(code(result)).toBe('INVALID_REGION');
  });

  it('passes a storage failure through', async () => {
    const failure = fail(new UnexpectedError());

    await expect(
      update(
        repository({
          updateAddressIfPending: jest.fn().mockResolvedValue(failure),
        }),
      ).execute(IDS.delivery, { city: 'Cali' }),
    ).resolves.toEqual(failure);
  });
});
