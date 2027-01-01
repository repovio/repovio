import { ApiUserQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated Query Kit request for system-user administration. */
export class UserQueryDto extends createZodDto(ApiUserQuerySchema) {}

/** Request for the groups of the user list. */
export class UserGroupQueryDto extends createZodDto(groupQuerySchemas.users) {}
