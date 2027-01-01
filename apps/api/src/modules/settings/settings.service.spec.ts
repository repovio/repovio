import { DefaultDateTimeFormat } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { SettingsService } from './settings.service.js';

const statusLabels = {
  APPROVED: 'repovio-approved',
  DONE: 'repovio-done',
  FAILED: 'repovio-failed',
  IN_PROGRESS: 'repovio-in-progress',
  IN_REVIEW: 'repovio-in-review',
  NEW: '',
  PLANNED: 'repovio-planned',
  REJECTED: 'repovio-rejected',
};

describe(
  'SettingsService',
  /** Groups scenarios for SettingsService. */ () => {
    const applicationSettings = {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    };
    const service = new SettingsService({ applicationSettings } as unknown as PrismaService);

    beforeEach(/** Prepares shared test state for beforeEach. */ () => jest.clearAllMocks());

    it(
      'returns global defaults before settings have been persisted',
      /** Verifies returns global defaults before settings have been persisted. */ async () => {
        applicationSettings.findUnique.mockResolvedValue(null);

        await expect(service.get()).resolves.toEqual({
          dateTimeFormat: DefaultDateTimeFormat.LOCALE_MEDIUM,
          issueRetentionDays: 90,
          pullRequestRetentionDays: 90,
          statusLabels,
          workflowRunRetentionDays: 90,
        });
        expect(applicationSettings.findUnique).toHaveBeenCalledWith({ where: { key: 'global' } });
      },
    );

    it(
      'returns only public persisted settings',
      /** Verifies returns only public persisted settings. */ async () => {
        applicationSettings.findUnique.mockResolvedValue({
          dateTimeFormat: DefaultDateTimeFormat.ISO,
          id: 'settings',
          issueRetentionDays: 45,
          key: 'global',
          pullRequestRetentionDays: 60,
          workflowRunRetentionDays: 180,
        });

        await expect(service.get()).resolves.toEqual({
          dateTimeFormat: DefaultDateTimeFormat.ISO,
          issueRetentionDays: 45,
          pullRequestRetentionDays: 60,
          statusLabels,
          workflowRunRetentionDays: 180,
        });
      },
    );

    it(
      'upserts the singleton global settings record',
      /** Verifies upserts the singleton global settings record. */ async () => {
        const input = {
          dateTimeFormat: DefaultDateTimeFormat.LOCALE_SHORT,
          issueRetentionDays: 30,
          pullRequestRetentionDays: 60,
          workflowRunRetentionDays: 90,
        };
        applicationSettings.upsert.mockResolvedValue({ ...input, id: 'settings', key: 'global' });

        await expect(service.update(input)).resolves.toEqual({ ...input, statusLabels });
        expect(applicationSettings.upsert).toHaveBeenCalledWith({
          create: { key: 'global', ...input },
          update: input,
          where: { key: 'global' },
        });
      },
    );

    it(
      'completes stored label names with their defaults',
      /** Verifies that new statuses keep a name. */ async () => {
        applicationSettings.findUnique.mockResolvedValue({ statusLabels: { APPROVED: 'ready', DONE: '' } });
        await expect(service.get()).resolves.toMatchObject({
          statusLabels: { ...statusLabels, APPROVED: 'ready', DONE: '' },
        });
      },
    );
  },
);
