import { ApiIssueQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated issue query with text search and AND-combined labels. */
export class IssueQueryDto extends createZodDto(ApiIssueQuerySchema) {}

/** Request for the groups of the issue list. */
export class IssueGroupQueryDto extends createZodDto(groupQuerySchemas.issues) {}
