import { maximumUpdateBundle as maximumUpdates } from '@repovio/schemas';

import type { PackageUpdate } from '~/types/api/resources';

/** Updates that one approval sends together, so they share one pull request. */
export interface PlannedUpdateRequest {
  major: boolean;
  repositoryName: string;
  repositoryOwner: string;
  updates: PackageUpdate[];
}

/** Identify the line of a file that an update changes. Only one new version can be approved for it. */
function targetOf(update: PackageUpdate): string {
  return JSON.stringify([
    update.repositoryId,
    update.manager,
    update.manifest,
    update.packageName,
    update.currentVersion,
  ]);
}

/**
 * Divide updates into the requests that the API accepts.
 *
 * @param updates - Selected updates of any repositories.
 * @returns One request per repository for patch and minor updates, followed by one for each of its major updates.
 */
export function planUpdateApprovals(updates: readonly PackageUpdate[]): PlannedUpdateRequest[] {
  return [...new Set(updates.map(/** Projects each entry. */ ({ repositoryId }) => repositoryId))].flatMap(
    /** Projects and flattens each entry. */ (id) => {
      const group = updates.filter(/** Keeps matching entries. */ ({ repositoryId }) => repositoryId === id);
      const { repositoryName, repositoryOwner } = group[0]!;
      const bundle = group.filter(/** Keeps matching entries. */ ({ updateType }) => updateType !== 'MAJOR');
      const chunks = Array.from(
        { length: Math.ceil(bundle.length / maximumUpdates) },
        /** Creates each entry. */ (_, index) => bundle.slice(index * maximumUpdates, (index + 1) * maximumUpdates),
      );
      const majors = group
        .filter(/** Keeps matching entries. */ ({ updateType }) => updateType === 'MAJOR')
        .map(/** Projects each entry. */ (update) => [update]);
      return [
        ...chunks.map(
          /** Projects each entry. */ (chunk) => ({ major: false, repositoryName, repositoryOwner, updates: chunk }),
        ),
        ...majors.map(
          /** Projects each entry. */ (major) => ({ major: true, repositoryName, repositoryOwner, updates: major }),
        ),
      ];
    },
  );
}

/**
 * Add one update to a selection. It replaces another new version of the same package in the same file.
 *
 * @param selected - Updates that are already selected.
 * @param update - Update to add.
 * @returns The new selection.
 */
export function selectUpdate(selected: readonly PackageUpdate[], update: PackageUpdate): PackageUpdate[] {
  const target = targetOf(update);
  return [...selected.filter(/** Keeps matching entries. */ (other) => targetOf(other) !== target), update];
}

/**
 * Add all updates of a list to a selection, with one version per package and file.
 *
 * @param selected - Updates that are already selected. Their versions stay.
 * @param updates - Updates to add. Patch and minor versions are preferred over major ones.
 * @returns The new selection.
 */
export function selectAllUpdates(
  selected: readonly PackageUpdate[],
  updates: readonly PackageUpdate[],
): PackageUpdate[] {
  const byTarget = new Map(selected.map(/** Projects each entry. */ (update) => [targetOf(update), update]));
  const preferred = [...updates].sort(
    /** Orders two entries. */ (left, right) =>
      Number(left.updateType === 'MAJOR') - Number(right.updateType === 'MAJOR'),
  );
  for (const update of preferred) if (!byTarget.has(targetOf(update))) byTarget.set(targetOf(update), update);
  return [...byTarget.values()];
}

/**
 * Describe how much of a list a selection covers.
 *
 * @param selected - Updates that are selected.
 * @param updates - Updates of the list.
 * @returns Whether one version of every package, none, or only some of them are selected.
 */
export function selectionState(
  selected: readonly PackageUpdate[],
  updates: readonly PackageUpdate[],
): boolean | 'indeterminate' {
  const selectedIds = new Set(selected.map(/** Projects each entry. */ ({ id }) => id));
  const covered = new Set(updates.filter(/** Keeps matching entries. */ ({ id }) => selectedIds.has(id)).map(targetOf));
  if (covered.size === 0) return false;
  return covered.size === new Set(updates.map(targetOf)).size || 'indeterminate';
}
