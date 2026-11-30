import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AnalyzeAudioRequestSchema, AnalyzeRequestSchema } from '../shared/schemas.js';
import { analyzeAudioNote, analyzeUtterance, type NluServiceConfig } from './nluService.js';

export function createApp(config?: NluServiceConfig) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '6mb' }));

  const resolvedConfig: NluServiceConfig = config ?? {
    geminiApiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 8000),
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'SafeDecision API',
      geminiConfigured: Boolean(resolvedConfig.geminiApiKey?.trim()),
      model: resolvedConfig.geminiModel || 'gemini-2.5-flash',
      simulationOnly: true,
    });
  });

  app.post('/api/nlu/analyze', async (req, res) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request payload',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }

    const result = await analyzeUtterance(parsed.data, resolvedConfig);
    res.json(result);
  });

  app.post('/api/nlu/analyze-audio', async (req, res) => {
    const parsed = AnalyzeAudioRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid audio upload payload',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }

    const result = await analyzeAudioNote(parsed.data, resolvedConfig);
    res.json(result);
  });

  // Serve built frontend in production if dist/ exists
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const directDist = path.resolve(__dirname, '../dist');
  const compiledDist = path.resolve(__dirname, '../../dist');
  const distDir = fs.existsSync(directDist) ? directDist : compiledDist;
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/).*/, (_req, res, next) => {
    res.sendFile(path.join(distDir, 'index.html'), (err) => {
      if (err) next();
    });
  });

  return app;
}

// Start server when run directly
const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(port, () => {
    console.log(
      `SafeDecision API listening on http://localhost:${port} (Gemini configured: ${Boolean(process.env.GEMINI_API_KEY?.trim())})`,
    );
  });
}
