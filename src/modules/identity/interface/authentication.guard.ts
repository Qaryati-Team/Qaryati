import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type {
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { PUBLIC_ROUTE } from '../../../common/http-access';
import { AuthenticationService } from '../application/authentication';

const requests = new WeakMap<
  Request,
  { context: TrustedExecutionContext; principal: TrustedPrincipal }
>();
export function authenticatedRequest(request: Request): {
  context: TrustedExecutionContext;
  principal: TrustedPrincipal;
} {
  const result = requests.get(request);
  if (!result) throw new UnauthorizedException();
  return result;
}
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<Request>();
    requests.delete(request);
    const count = request.rawHeaders.filter(
      (_, i) =>
        i % 2 === 0 && request.rawHeaders[i].toLowerCase() === 'authorization',
    ).length;
    if (count !== 1) throw new UnauthorizedException();
    const result = await this.authentication.authenticate(
      request.headers.authorization,
    );
    if (result.status === 'unavailable')
      throw new ServiceUnavailableException();
    if (result.status !== 'authenticated') throw new UnauthorizedException();
    requests.set(request, {
      context: result.context,
      principal: result.principal,
    });
    return true;
  }
}
