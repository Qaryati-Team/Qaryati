import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { STATUS_CODES } from 'node:http';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    let detail =
      status >= 500
        ? 'The request could not be completed.'
        : (STATUS_CODES[status] ?? 'Request rejected');

    if (exception instanceof HttpException && status < 500) {
      const body = exception.getResponse();
      const message =
        typeof body === 'object' && body !== null
          ? Reflect.get(body, 'message')
          : undefined;
      if (Array.isArray(message)) detail = message.join(', ');
    }
    if (!(exception instanceof HttpException)) {
      this.logger.error('Unhandled request failure');
    }

    response
      .status(status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: STATUS_CODES[status] ?? 'Error',
        status,
        detail,
      });
  }
}
