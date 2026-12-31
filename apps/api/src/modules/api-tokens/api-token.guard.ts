import { type ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ApiTokenPermission } from '@repovio/schemas';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { API_TOKEN_PERMISSIONS_KEY } from './accepts-api-token.decorator.js';
import { assertApiTokenQuery } from './api-token-query.js';
import { apiTokenPrefix, ApiTokenService } from './api-token.service.js';

interface AuthenticatedRequest {
  headers: { authorization?: string };
  query?: unknown;
  user?: AuthenticatedUser;
}

/** Accepts sessions on every protected route and API tokens only on routes that declare a permission. */
@Injectable()
export class ApiTokenGuard extends JwtAuthGuard {
  /**
   * Initialize ApiTokenGuard with its required dependencies.
   *
   * @param reflector - Nest metadata reader for the permissions of a route.
   * @param tokens - Service resolving the current access of an API token.
   */
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: ApiTokenService,
  ) {
    super();
  }

  /**
   * Authenticate a session or an API token and attach the resulting identity to the request.
   *
   * @param context - Nest execution context containing the current handler and HTTP request.
   * @returns True when the caller may continue to the policies of the route.
   * @throws UnauthorizedException - The credential is invalid, or the route does not accept API tokens.
   * @throws ForbiddenException - The API token lacks the permission of the route.
   * @throws BadRequestException - The query reaches beyond the resource of the route.
   */
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const accepted = this.reflector.get<ApiTokenPermission[] | undefined>(
      API_TOKEN_PERMISSIONS_KEY,
      context.getHandler(),
    );
    // Without a declared permission, the session check refuses the API token like any other unknown credential.
    if (!accepted || !token?.startsWith(apiTokenPrefix)) return (await super.canActivate(context)) as boolean;

    const user = await this.tokens.authenticate(token);
    const { permissions } = user.apiToken;
    if (!accepted.some(/** Checks one sufficient permission. */ (permission) => permissions.includes(permission)))
      throw new ForbiddenException();
    assertApiTokenQuery(request.query);
    request.user = user;
    return true;
  }
}
