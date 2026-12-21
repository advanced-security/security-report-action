import { afterEach, describe, expect, test, vi } from 'vitest';

import { getOctokit } from './github';
import { NullLogger } from './logging/NullLogger';

describe('getOctokit', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('does not log credentials from request options', async () => {
    const token = 'test-token-for-logging';
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue(new Response('{}', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetch);
    for (const name of ['http_proxy', 'HTTP_PROXY', 'https_proxy', 'HTTPS_PROXY']) {
      vi.stubEnv(name, '');
    }

    const octokit = getOctokit(token, 'https://api.example.test', new NullLogger());
    await octokit.request('GET /user', {
      headers: { authorization: `token ${token}` },
    });

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0][1].headers.authorization).toContain(token);
    expect(JSON.stringify([...debug.mock.calls, ...info.mock.calls])).not.toContain(token);
  });
});
