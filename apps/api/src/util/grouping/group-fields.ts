import type { GroupedList, GroupFieldName } from '@repovio/schemas';

import { ProviderType, RepositorySyncRequestStatus } from '../../generated/prisma/enums.js';

/** Records whose readable names can describe a group. */
export type GroupLabelSource = 'notificationChannel' | 'providerAccount' | 'providerActor' | 'repository' | 'workflow';

/** Enum, boolean, or text column of the listed resource. */
interface ScalarGroupField {
  kind: 'scalar';
  /** Set for columns without a value in some records. Their group comes last in both directions. */
  nullable?: true;
}

/** Relation with one value, grouped by its identifier and described by a readable name. */
export interface ForeignKeyGroupField {
  kind: 'foreignKey';
  label: GroupLabelSource;
}

/** Group value with the condition that selects its records. */
export interface GroupCondition {
  value: boolean | string | null;
  where: Record<string, unknown>;
}

/** Few known values behind a relation or an access rule. Every value is counted on its own. */
interface ConditionGroupField {
  groups: readonly GroupCondition[];
  kind: 'condition';
}

/** Description of one grouping field. */
export type GroupField = ConditionGroupField | ForeignKeyGroupField | ScalarGroupField;

/** Descriptions of all grouping fields of a list. */
export type GroupFields<L extends GroupedList> = Readonly<Record<GroupFieldName<L>, GroupField>>;

/** Grouping by a column that always has a value. */
export const scalarField: ScalarGroupField = { kind: 'scalar' };

/** Grouping by a column that can be empty. */
export const nullableField: ScalarGroupField = { kind: 'scalar', nullable: true };

/** Grouping by the repository of a record. */
export const repositoryField: ForeignKeyGroupField = { kind: 'foreignKey', label: 'repository' };

/** Grouping by the provider type of a repository. */
export const providerTypeField: ConditionGroupField = {
  groups: Object.values(ProviderType).map(
    /** Select one provider type. */ (value) => ({ value, where: { providerAccount: { providerType: value } } }),
  ),
  kind: 'condition',
};

/** Grouping by the provider type of the repository that a record belongs to. */
export const repositoryProviderTypeField: ConditionGroupField = {
  groups: providerTypeField.groups.map(
    /** Move the condition behind the repository. */ ({ value, where }) => ({ value, where: { repository: where } }),
  ),
  kind: 'condition',
};

/** Grouping by the synchronization state of a repository. Repositories without a request have no value. */
export const syncStatusField: ConditionGroupField = {
  groups: [
    ...Object.values(RepositorySyncRequestStatus).map(
      /** Select one state. */ (value) => ({ value, where: { syncRequest: { status: value } } }),
    ),
    { value: null, where: { syncRequest: null } },
  ],
  kind: 'condition',
};

/** Grouping fields of workflow runs. */
export const workflowRunGroupFields: GroupFields<'workflow-runs'> = {
  event: nullableField,
  providerType: repositoryProviderTypeField,
  repositoryId: repositoryField,
  status: scalarField,
  workflowId: { kind: 'foreignKey', label: 'workflow' },
};
