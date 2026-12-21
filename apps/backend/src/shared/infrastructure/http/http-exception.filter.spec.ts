import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const replyTo = (exception: unknown) => {
    const reply = jest.fn();
    const response = { res: true };
    const filter = new HttpExceptionFilter({
      httpAdapter: { reply },
    } as unknown as HttpAdapterHost);
    filter.catch(exception, {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost);
    expect(reply).toHaveBeenCalledWith(
      response,
      expect.anything(),
      expect.any(Number),
    );
    const [, body, status] = reply.mock.calls[0] as [
      unknown,
      { statusCode: number },
      number,
    ];
    expect(status).toBe(body.statusCode);
    return body;
  };

  it('passes bodies that already have a code unchanged', () => {
    const body = {
      statusCode: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: 'Nope',
    };

    expect(replyTo(new NotFoundException(body))).toEqual(body);
  });

  it('gives other HTTP errors a code derived from their status', () => {
    expect(replyTo(new NotFoundException('Cannot GET /nope'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /nope',
    });
    expect(replyTo(new HttpException('Too Many Requests', 429))).toEqual({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Too Many Requests',
    });
    expect(replyTo(new HttpException('Odd', 499))).toMatchObject({
      code: 'ERROR',
    });
    expect(replyTo(new BadRequestException())).toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('answers body-parser errors with their status and a generic message', () => {
    const tooLarge = Object.assign(
      new Error('request entity too large: 12000 bytes'),
      {
        status: 413,
      },
    );

    expect(replyTo(tooLarge)).toEqual({
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Payload Too Large',
    });
    expect(replyTo({ status: 499 })).toEqual({
      statusCode: 499,
      code: 'ERROR',
      message: 'Bad request',
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it.each([
    ['an error', new Error('boom')],
    ['a server-side status', Object.assign(new Error('x'), { status: 503 })],
    ['a thrown value', 'oops'],
    ['null', null],
  ])('answers a generic 500 for %s and logs it', (_, exception) => {
    expect(replyTo(exception)).toEqual({
      statusCode: 500,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred',
    });
    expect(logError).toHaveBeenCalledWith(
      'Unhandled error',
      expect.any(String),
    );
  });
});
