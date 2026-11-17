import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PolicyDecision } from '../application/policy';
import {
  AuthorizationDeniedError,
  PolicyRequest,
} from '../domain/authorization';
import { IdentityUnitOfWork } from '../infrastructure/unit-of-work';
import { authenticatedRequest } from './authentication.guard';

const POLICY = Symbol('policy-request');
export const RequirePolicy = (request: PolicyRequest) =>
  SetMetadata(POLICY, Object.freeze(structuredClone(request)));
/** HTTP preflight only. Mutating use cases MUST repeat policy inside their owning UnitOfWork. */
@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly policy: PolicyDecision,
    private readonly work: IdentityUnitOfWork,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = this.reflector.getAllAndOverride<PolicyRequest>(POLICY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!request) throw new ForbiddenException();
    const { principal } = authenticatedRequest(
      context.switchToHttp().getRequest(),
    );
    try {
      await this.work.run(async (transaction) => {
        if (
          (await this.policy.evaluate(request, { principal, transaction }))
            .effect !== 'allow'
        )
          throw new AuthorizationDeniedError();
      });
      return true;
    } catch (error) {
      if (error instanceof AuthorizationDeniedError)
        throw new ForbiddenException();
      throw new ServiceUnavailableException();
    }
  }
}
