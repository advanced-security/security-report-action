import { Octokit } from '@octokit/rest';
import { describe, expect, it, vi } from 'vitest';
import DataCollector from '../DataCollector';
import { NullLogger } from '../logging/NullLogger';
import { SecretScanningDataCollector } from './SecretScanningDataCollector';
import ReportData from '../templating/ReportData';
import Template from '../templating/Template';

describe('SecretScanningDataCollector', () => {
  it('fetches open and resolved alerts and reports only non-secret alert metadata', async () => {
    const paginate = vi.fn((_route: string, params: { state: string }) => Promise.resolve(
      params.state === 'open'
        ? [{
          state: 'open',
          secret_type_display_name: 'GitHub Personal Access Token',
          html_url: 'https://github.com/octo/repo/security/secret-scanning/1',
          created_at: '2025-01-01T00:00:00Z',
          secret: 'must-not-be-reported',
        }]
        : [{
          state: 'resolved',
          secret_type_display_name: 'AWS Access Key',
          html_url: 'https://github.com/octo/repo/security/secret-scanning/2',
          created_at: '2025-01-02T00:00:00Z',
          resolution: 'revoked',
          secret: 'also-must-not-be-reported',
        }],
    ));
    const octokit = { paginate } as unknown as Octokit;
    const repo = { owner: 'octo', repo: 'repo' };
    const results = await new SecretScanningDataCollector(octokit).fetchData(repo);

    expect(paginate).toHaveBeenCalledTimes(2);
    expect(paginate).toHaveBeenCalledWith(
      'GET /repos/:owner/:repo/secret-scanning/alerts',
      { ...repo, state: 'open', per_page: 100 },
    );
    expect(paginate).toHaveBeenCalledWith(
      'GET /repos/:owner/:repo/secret-scanning/alerts',
      { ...repo, state: 'resolved', per_page: 100 },
    );
    expect(results.open).toHaveLength(1);
    expect(results.resolved).toHaveLength(1);
    expect(JSON.stringify(results)).not.toContain('must-not-be-reported');

    const reportData = new ReportData({
      github: repo,
      secretScanning: results,
    });
    const payload = reportData.getJSONPayload();
    expect(payload.secretScanning).toEqual({
      open: {
        total: 1,
        alerts: [{
          type: 'GitHub Personal Access Token',
          state: 'open',
          created: '2025-01-01T00:00:00Z',
          url: 'https://github.com/octo/repo/security/secret-scanning/1',
          resolution: undefined,
        }],
      },
      resolved: {
        total: 1,
        alerts: [{
          type: 'AWS Access Key',
          state: 'resolved',
          created: '2025-01-02T00:00:00Z',
          url: 'https://github.com/octo/repo/security/secret-scanning/2',
          resolution: 'revoked',
        }],
      },
    });

    const html = new Template().render(payload, 'summary');
    expect(html).toContain('Secret Scanning');
    expect(html).toContain('GitHub Personal Access Token');
    expect(html).toContain('AWS Access Key');
    expect(html).not.toContain('must-not-be-reported');

    const secretScanningOnlyHtml = new Template().render({
      github: repo,
      secretScanning: payload.secretScanning,
    }, 'summary');
    expect(secretScanningOnlyHtml).toContain('Secret Scanning');
    expect(secretScanningOnlyHtml).toContain('GitHub Personal Access Token');
  });

  it('fails explicitly for malformed alert data', async () => {
    const octokit = {
      paginate: vi.fn().mockResolvedValue([{ state: 'open' }]),
    } as unknown as Octokit;

    await expect(new SecretScanningDataCollector(octokit).fetchData({ owner: 'octo', repo: 'repo' }))
      .rejects.toThrow('Received an invalid secret scanning alert');
  });

  it('does not request or include secret scanning data when disabled', async () => {
    const octokit = {
      repos: { get: vi.fn().mockResolvedValue({ data: {} }) },
      paginate: vi.fn(),
    } as unknown as Octokit;
    const collector = new DataCollector(octokit, new NullLogger(), 'octo/repo', 'refs/heads/main');

    const reportData = await collector.getPayload({
      codeScanning: false,
      secretScanning: false,
      softwareCompositionAnalysis: false,
    });

    expect(octokit.paginate).not.toHaveBeenCalled();
    expect(reportData.getJSONPayload().secretScanning).toBeUndefined();
  });
});
