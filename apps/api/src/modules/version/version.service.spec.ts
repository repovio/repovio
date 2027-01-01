import { parseReleaseVersion, VersionService } from './version.service.js';

describe(
  'VersionService',
  /** Groups scenarios for VersionService. */ () => {
    const originalFetch = global.fetch;

    afterEach(
      /** Restores shared test state for afterEach. */ () => {
        global.fetch = originalFetch;
      },
    );

    it(
      'returns the latest GitHub release without its tag prefix and caches it',
      /** Verifies returns the latest GitHub release without its tag prefix and caches it. */ async () => {
        const fetchMock = jest.fn().mockResolvedValue({
          json: jest.fn().mockResolvedValue({ tag_name: 'repovio@1.2.3' }),
          ok: true,
        });
        global.fetch = fetchMock as unknown as typeof fetch;
        const service = new VersionService();

        await expect(service.getLatest()).resolves.toEqual({ latest: '1.2.3' });
        await expect(service.getLatest()).resolves.toEqual({ latest: '1.2.3' });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('https://api.github.com/repos/repovio/repovio/releases/latest', {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'repovio' },
        });
      },
    );

    it(
      'returns null when the release lookup fails',
      /** Verifies returns null when the release lookup fails. */ async () => {
        global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;

        await expect(new VersionService().getLatest()).resolves.toEqual({ latest: null });
      },
    );

    it.each([
      ['v1.2.3', '1.2.3'],
      ['1.2.3', '1.2.3'],
      ['repovio@1.2.3', '1.2.3'],
      ['@repovio/app@v1.2.3-beta.1', '1.2.3-beta.1'],
      ['release-1.2.3', null],
      [undefined, null],
    ])(
      'parses release tag %s as %s',
      /** Verifies parses release tag %s as %s. */ (tagName, expected) => {
        expect(parseReleaseVersion(tagName)).toBe(expected);
      },
    );

    it(
      'does not cache a failed release lookup',
      /** Verifies does not cache a failed release lookup. */ async () => {
        const fetchMock = jest
          .fn()
          .mockRejectedValueOnce(new Error('offline'))
          .mockResolvedValueOnce({ json: jest.fn().mockResolvedValue({ tag_name: 'repovio@1.2.3' }), ok: true });
        global.fetch = fetchMock as unknown as typeof fetch;
        const service = new VersionService();

        await expect(service.getLatest()).resolves.toEqual({ latest: null });
        await expect(service.getLatest()).resolves.toEqual({ latest: '1.2.3' });
        expect(fetchMock).toHaveBeenCalledTimes(2);
      },
    );
  },
);
