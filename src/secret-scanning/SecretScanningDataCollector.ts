import { Octokit } from '@octokit/rest';
import { Repo } from '../github';

export type SecretScanningAlert = {
  state: 'open' | 'resolved',
  secret_type_display_name: string,
  html_url: string,
  created_at: string,
  resolution?: string | null,
}

export type SecretScanningResults = {
  open: SecretScanningAlert[],
  resolved: SecretScanningAlert[],
}

export class SecretScanningDataCollector {
  private readonly octokit: Octokit;

  constructor(octokit: Octokit) {
    this.octokit = octokit;
  }

  fetchData(repo: Repo): Promise<SecretScanningResults> {
    const fetchAlerts = (state: 'open' | 'resolved'): Promise<SecretScanningAlert[]> => {
      return this.octokit.paginate(
        'GET /repos/:owner/:repo/secret-scanning/alerts',
        { ...repo, state, per_page: 100 },
      ).then(alerts => {
        if (!Array.isArray(alerts)) {
          throw new Error(`Failed to retrieve ${state} secret scanning alerts for ${repo.owner}/${repo.repo}`);
        }
        return alerts.map(normalizeAlert);
      });
    };

    return Promise.all([fetchAlerts('open'), fetchAlerts('resolved')]).then(([open, resolved]) => ({
      open,
      resolved,
    }));
  }
}

function normalizeAlert(alert: unknown): SecretScanningAlert {
  if (typeof alert !== 'object' || alert === null) {
    throw new Error('Received an invalid secret scanning alert');
  }

  const candidate = alert as Record<string, unknown>;
  if (
    (candidate.state !== 'open' && candidate.state !== 'resolved')
    || typeof candidate.secret_type_display_name !== 'string'
    || typeof candidate.html_url !== 'string'
    || typeof candidate.created_at !== 'string'
    || (candidate.resolution !== undefined && candidate.resolution !== null && typeof candidate.resolution !== 'string')
  ) {
    throw new Error('Received an invalid secret scanning alert');
  }

  return {
    state: candidate.state,
    secret_type_display_name: candidate.secret_type_display_name,
    html_url: candidate.html_url,
    created_at: candidate.created_at,
    resolution: candidate.resolution,
  };
}
