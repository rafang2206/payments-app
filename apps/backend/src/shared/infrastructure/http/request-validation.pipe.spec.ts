import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import {
  invalidRequest,
  requestValidationPipe,
} from './request-validation.pipe';

describe('requestValidationPipe', () => {
  const pipe = requestValidationPipe();
  const schema = z.strictObject({
    email: z.email(),
    address: z.strictObject({ city: z.string().min(1) }),
  });
  const metadata = { type: 'body' as const, schema };

  it('hands the handler the parsed value', async () => {
    const body = { email: 'ana@example.com', address: { city: 'Cali' } };

    await expect(pipe.transform(body, metadata)).resolves.toEqual(body);
  });

  it('answers 400 with one error per field', async () => {
    const error = await pipe
      .transform(
        { email: 'nope', address: { city: '' }, role: 'admin' },
        metadata,
      )
      .catch((e: unknown) => e);

    expect(error).toMatchObject({
      status: HttpStatus.BAD_REQUEST,
      response: {
        statusCode: HttpStatus.BAD_REQUEST,
        code: 'INVALID_REQUEST',
        message: 'The request is not valid',
        errors: expect.arrayContaining([
          { field: 'email', message: expect.any(String) },
          { field: 'address.city', message: expect.any(String) },
          // strictObject rejects unknown keys such as an injected role.
          { field: '', message: expect.stringContaining('role') },
        ]),
      },
    });
  });

  it('ignores parameters without a schema', async () => {
    await expect(
      pipe.transform('anything', { type: 'param', data: 'id' }),
    ).resolves.toBe('anything');
  });

  it('names fields from path segments given as objects, and none without a path', () => {
    const response = invalidRequest([
      {
        message: 'Too small',
        path: [{ key: 'items' }, { key: 0 }, 'quantity'],
      },
      { message: 'Invalid body' },
    ]).getResponse();

    expect(response).toMatchObject({
      errors: [
        { field: 'items.0.quantity', message: 'Too small' },
        { field: '', message: 'Invalid body' },
      ],
    });
  });
});
