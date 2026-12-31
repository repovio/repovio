import { ApiPullRequestQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated pull-request query with text search and AND-combined labels. */
export class PullRequestQueryDto extends createZodDto(ApiPullRequestQuerySchema) {}

/** Request for the groups of the pull-request list. */
export class PullRequestGroupQueryDto extends createZodDto(groupQuerySchemas['pull-requests']) {}
