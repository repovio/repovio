import { ApiSecurityAlertQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated security-alert query with case-insensitive text search. */
export class SecurityAlertQueryDto extends createZodDto(ApiSecurityAlertQuerySchema) {}

/** Request for the groups of the security-alert list. */
export class SecurityAlertGroupQueryDto extends createZodDto(groupQuerySchemas['security-alerts']) {}
