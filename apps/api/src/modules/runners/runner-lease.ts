import { randomUUID } from 'node:crypto';

import { ConflictException } from '@nestjs/common';

import { Prisma } from '../../generated/prisma/client.js';

const leaseDurationMs = 10 * 60_000;

/** Temporary reservation of a job for one runner. */
export interface RunnerLease {
  /** Time at which the reservation ends without an extension. */
  expiresAt: Date;
  /** Secret that the runner repeats with every message about the job. */
  id: string;
}

/** Columns of a job that decide whether its lease is valid. */
export interface LeasedEntry {
  leaseExpiresAt: Date | null;
  leaseId: string | null;
  status: string;
}

/**
 * Calculate the end of a lease that starts or is extended now.
 *
 * @param now - Current time.
 * @returns The time 10 minutes later.
 */
export function leaseExpiry(now: Date): Date {
  return new Date(now.getTime() + leaseDurationMs);
}

/**
 * Build the condition for jobs that a runner can claim: available ones and those whose lease has expired.
 *
 * @param now - Current time.
 * @returns An SQL condition on the columns of the job table.
 */
export function whereClaimable(now: Date): Prisma.Sql {
  return Prisma.sql`("status" = 'AVAILABLE' OR ("status" = 'LEASED' AND "leaseExpiresAt" <= ${now}))`;
}

/**
 * Lease one job. Parallel callers never receive the same job.
 *
 * @param client - Database client or transaction.
 * @param table - Table with the lease columns. It must be a constant and never come from a request.
 * @param now - Current time.
 * @param candidate - Query for the identifier of at most one job. It must end with `FOR UPDATE SKIP LOCKED`.
 * @returns The identifier with its new lease, or null when no job is available.
 */
export async function leaseNext(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  table: string,
  now: Date,
  candidate: Prisma.Sql,
): Promise<{ id: string; lease: RunnerLease } | null> {
  const lease = { expiresAt: leaseExpiry(now), id: randomUUID() };
  // The materialized selection runs once, so that the statement cannot lock and lease further jobs.
  const [claimed] = await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH "candidate" AS MATERIALIZED (${candidate})
    UPDATE ${Prisma.raw(`"${table}"`)} AS "job"
    SET
      "status" = 'LEASED', "leaseId" = ${lease.id}::uuid, "leaseExpiresAt" = ${lease.expiresAt},
      "attempt" = "attempt" + 1, "startedAt" = ${now}, "updatedAt" = ${now}
    FROM "candidate"
    WHERE "job"."id" = "candidate"."id"
    RETURNING "job"."id"
  `);
  return claimed ? { id: claimed.id, lease } : null;
}

/**
 * Extend a lease that is still valid.
 *
 * @param client - Database client or transaction.
 * @param table - Table with the lease columns. It must be a constant and never come from a request.
 * @param now - Current time.
 * @param id - Local identifier of the job. The caller has checked that the runner may access it.
 * @param leaseId - Lease that the runner received.
 * @returns The new end of the lease.
 * @throws ConflictException - The lease is wrong or expired, or the job is no longer leased.
 */
export async function extendLease(
  client: Pick<Prisma.TransactionClient, '$executeRaw'>,
  table: string,
  now: Date,
  id: string,
  leaseId: string,
): Promise<Date> {
  const expiresAt = leaseExpiry(now);
  const extended = await client.$executeRaw(Prisma.sql`
    UPDATE ${Prisma.raw(`"${table}"`)}
    SET "leaseExpiresAt" = ${expiresAt}, "updatedAt" = ${now}
    WHERE "id" = ${id}::uuid AND "status" = 'LEASED' AND "leaseId" = ${leaseId}::uuid AND "leaseExpiresAt" > ${now}
  `);
  if (extended === 0) throw new ConflictException('The lease is not valid.');
  return expiresAt;
}

/**
 * Check whether a runner may report a result. The caller must have locked the job in the same transaction.
 *
 * @param entry - Current state of the job.
 * @param leaseId - Lease that the runner received.
 * @param now - Current time.
 * @returns True when the result must be stored, or false when the same lease already stored one.
 * @throws ConflictException - The lease is wrong or expired, or the job was cancelled.
 */
export function assertLease(entry: LeasedEntry, leaseId: string, now: Date): boolean {
  if (entry.leaseId !== leaseId || entry.status === 'AVAILABLE' || entry.status === 'CANCELLED')
    throw new ConflictException('The lease is not valid.');
  if (entry.status !== 'LEASED') return false;
  if (!entry.leaseExpiresAt || entry.leaseExpiresAt <= now) throw new ConflictException('The lease is not valid.');
  return true;
}
