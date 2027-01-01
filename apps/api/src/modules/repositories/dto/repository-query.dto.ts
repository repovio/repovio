import { ApiRepositoryQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated Query Kit request for repository administration. */
export class RepositoryQueryDto extends createZodDto(ApiRepositoryQuerySchema) {}

/** Request for the groups of the repository list. */
export class RepositoryGroupQueryDto extends createZodDto(groupQuerySchemas.repositories) {}
