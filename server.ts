import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const WORKFLOW_FILE = 'apk-studio-builder.yml';

interface DispatchPayload {
  appName: string;
  applicationId: string;
  versionName: string;
  versionCode: number;
  buildType: 'release' | 'debug';
  outputFormat: 'apk' | 'aab' | 'both';
  abiTargets: 'arm64-v8a' | 'armeabi-v7a,arm64-v8a' | 'armeabi-v7a,arm64-v8a,x86_64';
  minifyProguard: boolean;
  jsObfuscation: boolean;
}

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN?.trim() || '';
  const owner = process.env.GITHUB_OWNER?.trim() || '';
  const repo = process.env.GITHUB_REPO?.trim() || '';
  const ref = process.env.GITHUB_REF?.trim() || 'main';
  return {
    configured: Boolean(token && owner && repo),
    token,
    owner,
    repo,
    ref,
  };
}

function validateDispatchPayload(body: unknown): { valid: true; data: DispatchPayload } | { valid: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }
  const raw = body as Record<string, unknown>;
  const appName = typeof raw.appName === 'string' ? raw.appName.trim() : '';
  const applicationId = typeof raw.applicationId === 'string' ? raw.applicationId.trim() : '';
  const versionName = typeof raw.versionName === 'string' ? raw.versionName.trim() : '';
  const versionCode = Number(raw.versionCode);
  const buildType = raw.buildType;
  const outputFormat = raw.outputFormat;
  const abiTargets = raw.abiTargets;
  const minifyProguard = Boolean(raw.minifyProguard);
  const jsObfuscation = Boolean(raw.jsObfuscation);

  if (!appName || appName.length > 60) {
    return { valid: false, error: 'appName must be 1 to 60 characters.' };
  }
  if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(applicationId) || applicationId.length > 120) {
    return { valid: false, error: 'applicationId must be a valid reverse-domain package name (e.g. com.nexusnative.app).' };
  }
  if (!/^[a-zA-Z0-9._-]{1,30}$/.test(versionName)) {
    return { valid: false, error: 'versionName must be 1 to 30 alphanumeric/dot characters.' };
  }
  if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 99999999) {
    return { valid: false, error: 'versionCode must be an integer between 1 and 99999999.' };
  }
  if (buildType !== 'release' && buildType !== 'debug') {
    return { valid: false, error: 'buildType must be release or debug.' };
  }
  if (outputFormat !== 'apk' && outputFormat !== 'aab' && outputFormat !== 'both') {
    return { valid: false, error: 'outputFormat must be apk, aab, or both.' };
  }
  if (
    abiTargets !== 'arm64-v8a' &&
    abiTargets !== 'armeabi-v7a,arm64-v8a' &&
    abiTargets !== 'armeabi-v7a,arm64-v8a,x86_64'
  ) {
    return { valid: false, error: 'Invalid abiTargets selection.' };
  }

  return {
    valid: true,
    data: {
      appName,
      applicationId,
      versionName,
      versionCode,
      buildType,
      outputFormat,
      abiTargets,
      minifyProguard,
      jsObfuscation,
    },
  };
}

async function githubFetch(url: string, token: string, init?: RequestInit) {
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'NexusNative-APK-Studio',
      ...(init?.headers || {}),
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/builds/status', (_req: Request, res: Response) => {
    const cfg = getGitHubConfig();
    res.json({
      configured: cfg.configured,
      owner: cfg.owner || null,
      repo: cfg.repo || null,
      branch: cfg.ref,
      workflow: WORKFLOW_FILE,
    });
  });

  app.get('/api/builds/runs', async (_req: Request, res: Response) => {
    const cfg = getGitHubConfig();
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'GitHub Actions build engine is not configured. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO in environment secrets.',
      });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=15`;
      const ghRes = await githubFetch(url, cfg.token);
      const data = await ghRes.json() as { workflow_runs?: Array<Record<string, unknown>>; message?: string };
      if (!ghRes.ok) {
        res.status(ghRes.status).json({ error: data.message || 'Failed to query GitHub Actions runs.' });
        return;
      }

      const runs = (data.workflow_runs || []).map((run) => ({
        id: run.id,
        runNumber: run.run_number,
        status: run.status,
        conclusion: run.conclusion,
        createdAt: run.created_at,
        updatedAt: run.updated_at,
        htmlUrl: run.html_url,
        headBranch: run.head_branch,
        displayTitle: run.display_title,
      }));
      res.json({ configured: true, runs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'GitHub API request failed.' });
    }
  });

  app.post('/api/builds/dispatch', async (req: Request, res: Response) => {
    const cfg = getGitHubConfig();
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'GitHub Actions build engine is not configured. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO in environment secrets.',
      });
      return;
    }

    const parsed = validateDispatchPayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const d = parsed.data;
    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/workflows/${WORKFLOW_FILE}/dispatches`;
      const ghRes = await githubFetch(url, cfg.token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref: cfg.ref,
          inputs: {
            app_name: d.appName,
            application_id: d.applicationId,
            version_name: d.versionName,
            version_code: String(d.versionCode),
            build_type: d.buildType,
            output_format: d.outputFormat,
            abi_targets: d.abiTargets,
            minify_proguard: String(d.minifyProguard),
            js_obfuscation: String(d.jsObfuscation),
          },
        }),
      });

      if (!ghRes.ok) {
        const errBody = await ghRes.text();
        res.status(ghRes.status).json({ error: `GitHub Actions rejected dispatch: ${errBody}` });
        return;
      }

      res.status(202).json({
        dispatched: true,
        workflow: WORKFLOW_FILE,
        ref: cfg.ref,
        applicationId: d.applicationId,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to dispatch build.' });
    }
  });

  app.get('/api/builds/runs/:runId/artifacts', async (req: Request, res: Response) => {
    const cfg = getGitHubConfig();
    if (!cfg.configured) {
      res.status(503).json({ configured: false, error: 'GitHub Actions not configured.' });
      return;
    }
    const runId = req.params.runId;
    if (!/^\d+$/.test(runId)) {
      res.status(400).json({ error: 'Invalid runId.' });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/runs/${runId}/artifacts`;
      const ghRes = await githubFetch(url, cfg.token);
      const data = await ghRes.json() as { artifacts?: Array<Record<string, unknown>>; message?: string };
      if (!ghRes.ok) {
        res.status(ghRes.status).json({ error: data.message || 'Failed to fetch artifacts.' });
        return;
      }
      const artifacts = (data.artifacts || []).map((a) => ({
        id: a.id,
        name: a.name,
        sizeInBytes: a.size_in_bytes,
        expired: a.expired,
        createdAt: a.created_at,
      }));
      res.json({ artifacts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Artifact fetch failed.' });
    }
  });

  app.get('/api/builds/artifacts/:artifactId/download', async (req: Request, res: Response) => {
    const cfg = getGitHubConfig();
    if (!cfg.configured) {
      res.status(503).json({ configured: false, error: 'GitHub Actions not configured.' });
      return;
    }
    const artifactId = req.params.artifactId;
    if (!/^\d+$/.test(artifactId)) {
      res.status(400).json({ error: 'Invalid artifactId.' });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/artifacts/${artifactId}/zip`;
      const ghRes = await githubFetch(url, cfg.token);
      if (!ghRes.ok || !ghRes.body) {
        res.status(ghRes.status).json({ error: 'Unable to download artifact from GitHub Actions.' });
        return;
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="apk-artifact-${artifactId}.zip"`);
      const buffer = Buffer.from(await ghRes.arrayBuffer());
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Artifact download failed.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NexusNative server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
