import { Module } from '@nestjs/common';

import { SecurityUpdateService } from './security-update.service.js';

/** Shares the security marker of package updates with the provider synchronization. */
@Module({ exports: [SecurityUpdateService], providers: [SecurityUpdateService] })
export class SecurityUpdateModule {}
