import { describe, expect, test, vi } from 'vitest';
import { Octokit } from '@octokit/rest';

import { CodeScanningDataCollector } from './CodeScanningDataCollector';
import { NullLogger } from '../logging/NullLogger';

describe('CodeScanningDataCollector offline selection', () => {
  const repo = { owner: 'octocat', repo: 'hello-world' };
  const analyses = [
    {
      id: 10,
      commit_sha: 'different-sha',
      created_at: '2025-01-02T00:00:00Z',
      ref: 'refs/heads/main',
      sarif_id: 'sarif-upload',
    },
    {
      id: 9,
      commit_sha: 'requested-sha',
      created_at: '2025-01-01T00:00:00Z',
      ref: 'refs/heads/main',
      sarif_id: 'sarif-upload',
    },
  ];

  function createCollector() {
    const paginate = vi.fn(async (route: string, _params: Record<string, unknown>) => {
      if (route.endsWith('/analyses')) {
        return analyses;
      }
      return [];
    });
    const getAnalysis = vi.fn(async () => ({ data: { runs: [] } }));
    const octokit = {
      paginate,
      rest: { codeScanning: { getAnalysis } },
    } as unknown as Octokit;

    return {
      collector: new CodeScanningDataCollector(new NullLogger(), octokit),
      paginate,
    };
  }

  test('selects only the requested ref and commit sha', async () => {
    const { collector, paginate } = createCollector();

    const result = await collector.fetchData(repo, {
      ref: 'refs/heads/main',
      sha: 'requested-sha',
      sarifId: 'sarif-upload',
    });

    expect(result.codeScanning?.scan.id).toBe(9);
    expect(paginate).toHaveBeenCalledWith(
      'GET /repos/:owner/:repo/code-scanning/analyses',
      expect.objectContaining({
        owner: repo.owner,
        repo: repo.repo,
        ref: 'refs/heads/main',
        sarif_id: 'sarif-upload',
        tool_name: 'CodeQL',
      }),
    );
    expect(paginate.mock.calls[0][1]).not.toHaveProperty('sha');
  });

  test('returns no analysis when the requested sha does not match', async () => {
    const { collector } = createCollector();

    const result = await collector.fetchData(repo, {
      ref: 'refs/heads/main',
      sha: 'unavailable-sha',
    });

    expect(result.codeScanning).toBeUndefined();
  });
});
