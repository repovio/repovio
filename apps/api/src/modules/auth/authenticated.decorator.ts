import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';

import { PoliciesGuard } from '../../casl/policies.guard.js';
import { ApiTokenGuard } from '../api-tokens/api-token.guard.js';

/**
 * Require a session and make CASL policies available to an endpoint. API tokens are refused unless the handler also
 * declares `AcceptsApiToken`.
 *
 * @returns A composed decorator enabling authentication, CASL policies, and bearer API documentation.
 */
export const Authenticated = () => applyDecorators(UseGuards(ApiTokenGuard, PoliciesGuard), ApiBearerAuth());
