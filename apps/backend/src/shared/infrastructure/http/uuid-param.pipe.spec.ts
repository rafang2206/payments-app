import { HttpStatus } from '@nestjs/common';
import { uuidParam } from './uuid-param.pipe';

describe('uuidParam', () => {
  const pipe = uuidParam('INVALID_PRODUCT_ID');
  const metadata = { type: 'param' as const, data: 'id' };

  it('lets a UUID through', async () => {
    const id = '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b01';

    await expect(pipe.transform(id, metadata)).resolves.toBe(id);
  });

  it.each(['1', 'abc', "1' OR '1'='1", '5b3c8a1e-2f4d-4e6a-9b7c'])(
    'rejects %p with 400 and the domain error body',
    async (id) => {
      await expect(pipe.transform(id, metadata)).rejects.toMatchObject({
        status: HttpStatus.BAD_REQUEST,
        response: {
          statusCode: HttpStatus.BAD_REQUEST,
          code: 'INVALID_PRODUCT_ID',
          message: 'The id must be a UUID',
        },
      });
    },
  );
});
