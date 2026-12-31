import { ApiWorkflowRunQuerySchema, groupQuerySchemas } from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Paginated workflow-run query with an optional workflow-name search term. */
export class WorkflowRunQueryDto extends createZodDto(ApiWorkflowRunQuerySchema) {}

/** Request for the groups of the workflow-run list. */
export class WorkflowRunGroupQueryDto extends createZodDto(groupQuerySchemas['workflow-runs']) {}

/** Request for the groups of the runs that wait for an approval. */
export class AwaitingApprovalGroupQueryDto extends createZodDto(groupQuerySchemas['workflow-runs/awaiting-approval']) {}
