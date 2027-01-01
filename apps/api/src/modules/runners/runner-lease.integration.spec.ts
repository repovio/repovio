import { randomUUID } from 'node:crypto';

import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  assertLease,
  extendLease,
  type LeasedEntry,
  leaseExpiry,
  leaseNext,
  type RunnerLease,
  whereClaimable,
} from './runner-lease.js';

const table = 'runner_lease_test_jobs';
const start = new Date('2026-12-01T10:00:00.000Z');

/** Calculate a time relative to the start of a scenario. */
function minutes(value: number): Date {
  return new Date(start.getTime() + value * 60_000);
}

/** Exercises the lease protocol with a table that has the columns of the later job tables. */
describe(
  'Runner leases',
  /** Shares one test table. */ () => {
    const db = new PrismaService();

    beforeAll(
      /** Creates the test table. */ async () => {
        await db.$connect();
        await db.$executeRaw`DROP TABLE IF EXISTS "runner_lease_test_jobs"`;
        await db.$executeRaw`
        CREATE TABLE "runner_lease_test_jobs" (
          "id" UUID PRIMARY KEY, "position" INTEGER NOT NULL, "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
          "leaseId" UUID, "leaseExpiresAt" TIMESTAMP(3), "attempt" INTEGER NOT NULL DEFAULT 0,
          "startedAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3), "results" INTEGER NOT NULL DEFAULT 0
        )`;
      },
    );
    beforeEach(
      /** Removes the jobs of the previous scenario. */ async () => {
        await db.$executeRaw`DELETE FROM "runner_lease_test_jobs"`;
      },
    );
    afterAll(
      /** Removes the test table. */ async () => {
        await db.$executeRaw`DROP TABLE "runner_lease_test_jobs"`;
        await db.$disconnect();
      },
    );

    /** Store available jobs in a fixed order. */
    async function createJobs(count: number): Promise<string[]> {
      const ids = Array.from({ length: count }, /** Creates one identifier. */ () => randomUUID());
      for (const [position, id] of ids.entries())
        await db.$executeRaw`INSERT INTO "runner_lease_test_jobs" ("id", "position") VALUES (${id}::uuid, ${position})`;
      return ids;
    }

    /** Claim the first job that is available. */
    function claim(
      now: Date,
      client: Pick<Prisma.TransactionClient, '$queryRaw'> = db,
    ): Promise<{ id: string; lease: RunnerLease } | null> {
      return leaseNext(
        client,
        table,
        now,
        Prisma.sql`
        SELECT "id" FROM "runner_lease_test_jobs" WHERE ${whereClaimable(now)}
        ORDER BY "position" LIMIT 1 FOR UPDATE SKIP LOCKED`,
      );
    }

    /** Read a job and lock it when a transaction is given. */
    async function read(id: string, client: Pick<Prisma.TransactionClient, '$queryRaw'> = db) {
      const [job] = await client.$queryRaw<Array<LeasedEntry & { attempt: number; results: number }>>`
      SELECT "status", "leaseId", "leaseExpiresAt", "attempt", "results"
      FROM "runner_lease_test_jobs" WHERE "id" = ${id}::uuid FOR UPDATE`;
      return job!;
    }

    /** Store a result like a later job type: lock, check, and write in one transaction. */
    function report(id: string, leaseId: string, now: Date): Promise<boolean> {
      return db.$transaction(
        /** Stores the result once. */ async (transaction) => {
          if (!assertLease(await read(id, transaction), leaseId, now)) return false;
          await transaction.$executeRaw`
          UPDATE "runner_lease_test_jobs" SET "status" = 'SUCCEEDED', "results" = "results" + 1
          WHERE "id" = ${id}::uuid`;
          return true;
        },
      );
    }

    it(
      'gives each job to one of many parallel runners',
      /** Verifies exclusive claims without gaps. */ async () => {
        const ids = await createJobs(8);
        const claims = await Promise.all(Array.from({ length: 20 }, /** Claims one job. */ () => claim(start)));
        const claimed = claims.flatMap(/** Keeps successful claims. */ (entry) => (entry ? [entry.id] : []));
        expect(claimed.toSorted()).toEqual(ids.toSorted());
        for (const id of ids) expect(await read(id)).toMatchObject({ attempt: 1, status: 'LEASED' });
      },
    );

    it(
      'skips a job that another transaction is claiming',
      /** Verifies the row lock without relying on timing. */ async () => {
        const [first, second] = await createJobs(2);
        await db.$transaction(
          /** Holds the lock of the first job. */ async (transaction) => {
            expect((await claim(start, transaction))?.id).toBe(first);
            expect((await claim(start))?.id).toBe(second);
            expect(await claim(start)).toBeNull();
          },
        );
      },
    );

    it(
      'leases a job again after 10 minutes and refuses the old lease',
      /** Verifies expiry and the new secret. */ async () => {
        const [id] = await createJobs(1);
        const old = (await claim(start))!;
        expect(old).toEqual({ id, lease: { expiresAt: minutes(10), id: expect.any(String) as string } });
        expect(await claim(minutes(9))).toBeNull();
        await expect(report(id!, old.lease.id, minutes(10))).rejects.toMatchObject({ status: 409 });

        const next = (await claim(minutes(10)))!;
        expect(next.id).toBe(id);
        expect(next.lease.id).not.toBe(old.lease.id);
        expect(await read(id!)).toMatchObject({ attempt: 2, leaseExpiresAt: minutes(20) });
        await expect(report(id!, old.lease.id, minutes(11))).rejects.toMatchObject({ status: 409 });
        await expect(extendLease(db, table, minutes(11), id!, old.lease.id)).rejects.toMatchObject({ status: 409 });
        expect(await report(id!, next.lease.id, minutes(11))).toBe(true);
      },
    );

    it(
      'extends only a valid lease',
      /** Verifies extension, expiry, and a wrong secret. */ async () => {
        const [id] = await createJobs(1);
        const { lease } = (await claim(start))!;
        expect(await extendLease(db, table, minutes(8), id!, lease.id)).toEqual(leaseExpiry(minutes(8)));
        expect(await claim(minutes(12))).toBeNull();
        await expect(extendLease(db, table, minutes(12), id!, randomUUID())).rejects.toMatchObject({ status: 409 });
        await expect(extendLease(db, table, minutes(18), id!, lease.id)).rejects.toMatchObject({ status: 409 });
        expect((await read(id!)).leaseExpiresAt).toEqual(minutes(18));
      },
    );

    it(
      'stores a repeated result once',
      /** Verifies sequential and parallel repetition after the expiry. */ async () => {
        const [id] = await createJobs(1);
        const { lease } = (await claim(start))!;
        const reports = await Promise.all(
          Array.from({ length: 5 }, /** Sends the same result. */ () => report(id!, lease.id, minutes(1))),
        );
        expect(reports.filter(Boolean)).toHaveLength(1);
        expect(await report(id!, lease.id, minutes(30))).toBe(false);
        await expect(report(id!, randomUUID(), minutes(1))).rejects.toMatchObject({ status: 409 });
        await expect(extendLease(db, table, minutes(1), id!, lease.id)).rejects.toMatchObject({ status: 409 });
        expect(await claim(minutes(30))).toBeNull();
        expect((await read(id!)).results).toBe(1);
      },
    );

    it.each(['CANCELLED', 'AVAILABLE'])(
      'refuses a result for a job with the status %s',
      /** Verifies that a withdrawn job accepts nothing. */ async (status) => {
        const [id] = await createJobs(1);
        const { lease } = (await claim(start))!;
        await db.$executeRaw`UPDATE "runner_lease_test_jobs" SET "status" = ${status} WHERE "id" = ${id}::uuid`;
        await expect(report(id!, lease.id, minutes(1))).rejects.toMatchObject({ status: 409 });
        await expect(extendLease(db, table, minutes(1), id!, lease.id)).rejects.toMatchObject({ status: 409 });
        expect((await read(id!)).results).toBe(0);
      },
    );
  },
);
