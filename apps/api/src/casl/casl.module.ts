import { Module } from '@nestjs/common';

import { ApiTokenService } from '../modules/api-tokens/api-token.service.js';
import { CaslAbilityFactory } from './casl-ability.factory.js';
import { PoliciesGuard } from './policies.guard.js';

/** Registers the casl module providers and imports with Nest. */ @Module({
  providers: [ApiTokenService, CaslAbilityFactory, PoliciesGuard],
  exports: [ApiTokenService, CaslAbilityFactory, PoliciesGuard],
})
export class CaslModule {}
