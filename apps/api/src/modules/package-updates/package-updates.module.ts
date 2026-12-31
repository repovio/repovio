import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { RunnersModule } from '../runners/runners.module.js';
import { PackageInventoryController } from './package-inventory.controller.js';
import { PackageInventoryService } from './package-inventory.service.js';
import { PackageUpdatesQueryService } from './package-updates-query.service.js';
import { PackageUpdatesController } from './package-updates.controller.js';
import { SecurityUpdateModule } from './security-update.module.js';

/** Registers package inventories and the overview of available updates. */
@Module({
  controllers: [PackageInventoryController, PackageUpdatesController],
  imports: [CaslModule, RunnersModule, SecurityUpdateModule],
  providers: [PackageInventoryService, PackageUpdatesQueryService],
})
export class PackageUpdatesModule {}
