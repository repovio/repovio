/**
 * Prisma 7-compatible CASL exports bound to Repovio's generated client setup.
 *
 * Keep these imports behind one module because Prisma 7 generates the client to
 * `src/generated/prisma` instead of the legacy `@prisma/client` location.
 */
import type { Model, PrismaQueryOf } from '@casl/prisma/runtime';

import { createCaslAccessibleWhere } from '@querry-kit/nest/casl';

import type { Prisma } from '../generated/prisma/client.js';
import { CaslAction } from './casl-action.js';
import type { CaslSubject } from './casl-subject.js';
import type { AppAbility } from './types.js';

export { accessibleBy, createPrismaAbility } from '@casl/prisma/runtime';

/** Prisma where-input factory for Repovio's generated Prisma 7 client. */
export type RepovioPrismaQuery = PrismaQueryOf<Prisma.TypeMap, Model<Record<string, never>, string>>;

const permittedWhere = createCaslAccessibleWhere<AppAbility, CaslSubject, CaslAction>({ action: CaslAction.Read });

/**
 * Restrict a query to the records that the caller may read.
 *
 * Without any rule for the subject, CASL returns an empty `OR`. Prisma ignores it inside `AND` and would return every
 * record, so this function uses a condition that no record meets.
 *
 * @param ability - Current ability of the caller.
 * @param subject - Kind of the requested records.
 * @returns A Prisma condition that selects only readable records.
 */
export function readableWhere(ability: AppAbility, subject: CaslSubject): object {
  return ability.can(CaslAction.Read, subject) ? (permittedWhere(ability, subject) as object) : { id: { in: [] } };
}
