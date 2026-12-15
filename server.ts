import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(DIST_DIR, 'index.html')));

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
]);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MODEL_ATTEMPT_TIMEOUT_MS = 22_000;

interface ModelCandidate {
  name: string;
  thinkingLevel?: ThinkingLevel;
  attempts: number;
}

const MODEL_CANDIDATES: ModelCandidate[] = [
  { name: 'gemini-3.5-flash-lite', attempts: 3 },
  { name: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, attempts: 1 },
];

const SYSTEM_INSTRUCTION =
  'You are a friendly, expert wildlife biologist and natural history field guide author. Carefully inspect the user-submitted photo. If a real animal (wild animal, domestic pet, bird, insect, reptile, amphibian, fish, or marine creature) is present, set isAnimalDetected to true and provide accurate, engaging, easy-to-read details about its common name, binomial scientific name, habitat, food habits, and 4 genuinely interesting facts. If multiple animals are visible, focus on the primary subject. If the photo is blurry or only partially shows an animal, give your best educated identification and set confidence to Medium or Low. If no real animal is visible (for example, only plants, food, vehicles, buildings, plush toys, or drawings), set isAnimalDetected to false and write a warm, friendly notAnimalMessage explaining what you see and inviting them to try another photo.';

const ANIMAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isAnimalDetected: {
      type: Type.BOOLEAN,
      description:
        'True if a real animal (wild or domestic, including birds, insects, reptiles, amphibians, fish, mammals, marine life, or arachnids) is clearly visible in the photo. False if no animal is visible.',
    },
    notAnimalMessage: {
      type: Type.STRING,
      description:
        'If isAnimalDetected is false, a warm, helpful 1-2 sentence explanation of what appears in the photo and how to take a clearer animal photo. Empty string if an animal is detected.',
    },
    commonName: {
      type: Type.STRING,
      description: 'The widely recognized English common name of the animal (e.g., Red Fox, Green Sea Turtle).',
    },
    scientificName: {
      type: Type.STRING,
      description: 'The binomial Latin scientific name (e.g., Vulpes vulpes, Chelonia mydas).',
    },
    animalGroup: {
      type: Type.STRING,
      description: 'Taxonomic group in plain English (e.g., Mammal, Bird, Marine Reptile, Insect, Fish, Amphibian).',
    },
    confidence: {
      type: Type.STRING,
      description: 'Identification confidence level: High, Medium, or Low.',
    },
    shortSummary: {
      type: Type.STRING,
      description: 'A welcoming, beginner-friendly 1-2 sentence overview of the animal.',
    },
    habitat: {
      type: Type.STRING,
      description:
        'A clear, readable 2-3 sentence description of the natural environments and ecosystems where this animal lives.',
    },
    geographicRange: {
      type: Type.STRING,
      description: 'Short geographic distribution summary (e.g., North America, Europe, and Northern Asia).',
    },
    dietType: {
      type: Type.STRING,
      description: 'Primary diet classification (e.g., Omnivore, Carnivore, Herbivore, Insectivore, Nectarivore).',
    },
    foodHabits: {
      type: Type.STRING,
      description:
        'A clear, engaging 2-3 sentence explanation of what this animal eats and how it hunts, grazes, or forages.',
    },
    interestingFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exactly 4 accurate, surprising, beginner-friendly facts about this animal.',
    },
    conservationStatus: {
      type: Type.STRING,
      description:
        'IUCN status or domesticated status in plain English (e.g., Least Concern, Vulnerable, Endangered, Domesticated).',
    },
  },
  required: [
    'isAnimalDetected',
    'notAnimalMessage',
    'commonName',
    'scientificName',
    'animalGroup',
    'confidence',
    'shortSummary',
    'habitat',
    'geographicRange',
    'dietType',
    'foodHabits',
    'interestingFacts',
    'conservationStatus',
  ],
};

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeMimeType(mime: string): string {
  const cleaned = mime.toLowerCase().trim().split(';')[0] ?? '';
  if (cleaned === 'image/jpg') return 'image/jpeg';
  return cleaned;
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const err = error as { status?: number; statusCode?: number; code?: number };
  return err.status ?? err.statusCode ?? (typeof err.code === 'number' ? err.code : undefined);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${timeoutMs}ms`) as Error & { status?: number };
      err.status = 504;
      reject(err);
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function isNonFallbackError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const upper = getErrorMessage(error).toUpperCase();
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('INVALID_ARGUMENT')
  );
}

function isTransientError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const upper = getErrorMessage(error).toUpperCase();
  return (
    status === undefined ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('TIMED OUT')
  );
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    return JSON.parse(unfenced) as Record<string, unknown>;
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new SyntaxError('Response was not valid JSON');
  }
}

async function identifyWithGemini(
  ai: GoogleGenAI,
  mimeType: string,
  base64Data: string,
): Promise<{ text: string; modelUsed: string }> {
  let primaryError: unknown;
  let lastError: unknown;

  for (let idx = 0; idx < MODEL_CANDIDATES.length; idx++) {
    const candidate = MODEL_CANDIDATES[idx];
    for (let attempt = 1; attempt <= candidate.attempts; attempt++) {
      const startedAt = Date.now();
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: candidate.name,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
                {
                  text: 'Identify the animal in this photograph and return a clear, accurate, beginner-friendly natural history field guide entry in JSON format.',
                },
              ],
            },
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: ANIMAL_SCHEMA,
              ...(candidate.thinkingLevel
                ? { thinkingConfig: { thinkingLevel: candidate.thinkingLevel } }
                : {}),
            },
          }),
          MODEL_ATTEMPT_TIMEOUT_MS,
          `Gemini (${candidate.name})`,
        );

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error(`Empty response from ${candidate.name}`);
        }

        console.log(
          `[POST /api/identify] Identified with ${candidate.name} in ${Date.now() - startedAt}ms`,
        );
        return { text: rawText, modelUsed: candidate.name };
      } catch (error) {
        lastError = error;
        if (idx === 0) primaryError = error;
        const status = getErrorStatus(error);
        console.warn(
          `[POST /api/identify] ${candidate.name} attempt ${attempt}/${candidate.attempts} failed (status=${status ?? 'unknown'}): ${getErrorMessage(error).slice(0, 200)}`,
        );

        if (isNonFallbackError(error)) {
          throw error;
        }

        if (attempt < candidate.attempts && isTransientError(error)) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }

        break;
      }
    }
  }

  // If the primary model had a temporary 503 spike and the fallback hit a 429 quota limit,
  // report the primary 503 so the user knows a quick retry will work.
  if (primaryError && getErrorStatus(primaryError) === 503 && getErrorStatus(lastError) === 429) {
    throw primaryError;
  }

  throw lastError ?? new Error('All Gemini identification models failed.');
}

function createFriendlyError(error: unknown): { status: number; message: string; code: string } {
  const status = getErrorStatus(error);
  const rawMessage = getErrorMessage(error);
  const upper = rawMessage.toUpperCase();

  if (
    status === 401 ||
    status === 403 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message:
        'The Gemini API key could not be verified. Please check your GEMINI_API_KEY in the Settings > Secrets panel and try again.',
    };
  }

  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'The Gemini API quota limit has been reached. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.',
    };
  }

  if (status === 503 || upper.includes('UNAVAILABLE') || upper.includes('HIGH DEMAND')) {
    return {
      status: 503,
      code: 'MODEL_BUSY',
      message:
        'Gemini AI is temporarily experiencing high demand. Please wait a few seconds and tap Try Again.',
    };
  }

  if (status === 504 || upper.includes('TIMED OUT')) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message:
        'The identification took longer than expected and timed out. Please try again with a clear photo.',
    };
  }

  if (status === 400 || upper.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'INVALID_IMAGE',
      message:
        'We could not read this photo format. Please try a standard JPG, PNG, or WebP image.',
    };
  }

  return {
    status: 502,
    code: 'IDENTIFICATION_FAILED',
    message:
      'Something went wrong while contacting Gemini AI. Please check your connection and try again.',
  };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '22mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/identify', async (req: Request, res: Response) => {
    try {
      const body = req.body as { imageBase64?: unknown; mimeType?: unknown };

      if (typeof body.imageBase64 !== 'string' || !body.imageBase64.trim()) {
        res.status(400).json({
          code: 'MISSING_IMAGE',
          error: 'Please choose or take a photo of an animal first.',
        });
        return;
      }

      let rawBase64 = body.imageBase64.trim();
      let detectedMime = typeof body.mimeType === 'string' ? body.mimeType : '';

      const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/s);
      if (dataUrlMatch) {
        detectedMime = detectedMime || dataUrlMatch[1];
        rawBase64 = dataUrlMatch[2];
      }

      const normalizedMime = normalizeMimeType(detectedMime || 'image/jpeg');
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({
          code: 'UNSUPPORTED_FORMAT',
          error: 'This file format is not supported. Please upload a JPG, PNG, WebP, or HEIC photo.',
        });
        return;
      }

      const cleanBase64 = rawBase64.replace(/\s+/g, '');
      const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (estimatedBytes < 64) {
        res.status(400).json({
          code: 'EMPTY_IMAGE',
          error: 'The selected image appears to be empty or corrupted. Please try another photo.',
        });
        return;
      }
      if (estimatedBytes > MAX_IMAGE_BYTES) {
        res.status(413).json({
          code: 'IMAGE_TOO_LARGE',
          error: 'This photo is too large (over 15 MB). Please choose a smaller image or take a new photo.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error:
            'Gemini AI is not configured yet. Please ensure GEMINI_API_KEY is available in Settings > Secrets.',
        });
        return;
      }

      const { text: rawText } = await identifyWithGemini(ai, normalizedMime, cleanBase64);

      let parsed: Record<string, unknown>;
      try {
        parsed = extractJsonObject(rawText);
      } catch {
        res.status(502).json({
          code: 'PARSE_ERROR',
          error: 'We received an unexpected response format. Please try identifying the photo again.',
        });
        return;
      }

      const confidenceRaw = String(parsed.confidence ?? 'Medium');
      const confidence =
        confidenceRaw === 'High' || confidenceRaw === 'Medium' || confidenceRaw === 'Low'
          ? confidenceRaw
          : 'Medium';

      const facts = Array.isArray(parsed.interestingFacts)
        ? parsed.interestingFacts.map((fact) => String(fact).trim()).filter(Boolean)
        : [];

      res.json({
        result: {
          isAnimalDetected: Boolean(parsed.isAnimalDetected),
          notAnimalMessage: String(parsed.notAnimalMessage ?? '').trim(),
          commonName: String(parsed.commonName ?? '').trim(),
          scientificName: String(parsed.scientificName ?? '').trim(),
          animalGroup: String(parsed.animalGroup ?? 'Animal').trim(),
          confidence,
          shortSummary: String(parsed.shortSummary ?? '').trim(),
          habitat: String(parsed.habitat ?? '').trim(),
          geographicRange: String(parsed.geographicRange ?? '').trim(),
          dietType: String(parsed.dietType ?? '').trim(),
          foodHabits: String(parsed.foodHabits ?? '').trim(),
          interestingFacts: facts,
          conservationStatus: String(parsed.conservationStatus ?? '').trim(),
        },
      });
    } catch (error) {
      console.error('[POST /api/identify] Error:', error);
      const friendly = createFriendlyError(error);
      res.status(friendly.status).json({
        code: friendly.code,
        error: friendly.message,
      });
    }
  });

  // Catch oversized JSON payloads or malformed JSON bodies cleanly
  app.use((err: Error & { type?: string; status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({
        code: 'IMAGE_TOO_LARGE',
        error: 'This photo is too large to upload. Please choose a photo smaller than 15 MB.',
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'The upload request was malformed. Please try selecting your photo again.',
      });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Animal Identifier AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
