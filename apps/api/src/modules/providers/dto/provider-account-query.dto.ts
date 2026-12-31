import { ApiProviderAccountQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated Query Kit request for provider-account administration. */
export class ProviderAccountQueryDto extends createZodDto(ApiProviderAccountQuerySchema) {}

/** Request for the groups of the provider-account list. */
export class ProviderAccountGroupQueryDto extends createZodDto(groupQuerySchemas['provider-accounts']) {}
