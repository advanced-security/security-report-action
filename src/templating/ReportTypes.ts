
import Vulnerability from '../dependencies/Vulnerability';
import DependencySet from '../dependencies/DependencySet';
import CodeScanningResults from '../code-scanning/CodeScanningResults';
import { Repo } from '../github';
import { GitHubSarifRule, SarifRuleJson } from '../code-scanning/GitHubSarifRule';
import { CodeScanningAnalysisWithSarifData } from '../code-scanning/GitHubCodeScanning';
import { SecretScanningAlert } from '../secret-scanning/SecretScanningDataCollector';


//TODO might not be valid now
export type CodeScanningRules = {
  [key: string]: GitHubSarifRule
}

export type CollectedData = {
  github: Repo
  vulnerabilities?: Vulnerability[],
  dependencies?: DependencySet[],
  codeScanning?: CodeScanningAnalysisWithSarifData,
  codeScanningOpen?: CodeScanningResults,
  codeScanningClosed?: CodeScanningResults,
  secretScanning?: {
    open: SecretScanningAlert[],
    resolved: SecretScanningAlert[],
  },
}

export type JsonPayload = {
  github: Repo,
  metadata: {
    created: string,
  }
  sca: {
    dependencies: DependencySummary
    vulnerabilities: {
      total: number
      bySeverity: ServerityToVulnerabilities
    }
  },
  scanning: {
    rules: SarifRuleJson[],
    cwe: CWECoverage | {},
    results: CodeScanSummary
  },
  secretScanning?: SecretScanningSummary,
}

export type DependencySummary = {
  manifests: {
    processed: Manifest[],
    unprocessed: Manifest[],
  },
  totalDependencies: number,
  dependencies: Dependencies
}

export type Manifest = {
  filename: string,
  path: string,
}

export type Dependencies = {
  [key: string]: Dependency[]
}

export type Dependency = {
  name: string,
  type: string,
  version: string
}

export type ServerityToVulnerabilities = {
  [key: string]: Vulnerability[]
}

export type AlertSummary = {
  tool: string | null,
  name: string,
  state: string,
  created: string,
  url: string,
  rule: {
    id: string
    details?: GitHubSarifRule
  }
}

export type SeverityToAlertSummary = {
  [key: string]: AlertSummary[]
}

export type CodeScanResults = {
  total: number,
  scans: SeverityToAlertSummary
}

export type CWECoverage = {
  cweToRules: {[key: string]: GitHubSarifRule[]},
  cwes: string[]
}

export type CodeScanSummary = {
  open: CodeScanResults,
  closed: CodeScanResults
}

export type SecretScanningAlertSummary = {
  type: string,
  state: 'open' | 'resolved',
  created: string,
  url: string,
  resolution?: string | null,
}

export type SecretScanningStatusSummary = {
  total: number,
  alerts: SecretScanningAlertSummary[],
}

export type SecretScanningSummary = {
  open: SecretScanningStatusSummary,
  resolved: SecretScanningStatusSummary,
}