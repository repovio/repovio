import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { featureModules } from './feature-modules.js';
import { SchemaStateGuard } from './modules/health/schema-state.guard.js';

/** Registers the app module providers and imports with Nest. */ @Module({
  imports: [ThrottlerModule.forRoot([{ limit: 120, ttl: 60_000 }]), ...featureModules],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SchemaStateGuard },
  ],
})
export class AppModule {}
