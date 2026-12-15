import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { IdentificationResult } from './components/IdentificationResult';
import { PhotoUploadPanel } from './components/PhotoUploadPanel';
import { RecentFinds } from './components/RecentFinds';
import { SampleGallery } from './components/SampleGallery';
import { SAMPLE_PHOTOS } from './data/samples';
import type {
  AnimalIdentification,
  IdentificationHistoryItem,
  SamplePhoto,
} from './types/animal';
import {
  processImageFile,
  processSampleImageUrl,
  type ProcessedImage,
} from './utils/imageProcessor';

const HISTORY_STORAGE_KEY = 'animal-identifier-ai:history:v1';
const MAX_HISTORY_ITEMS = 6;
const IDENTIFY_TIMEOUT_MS = 60_000;

function loadHistory(): IdentificationHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function saveHistory(items: IdentificationHistoryItem[]) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Storage might be full or unavailable in private browsing; fail silently
  }
}

export default function App() {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const [currentImage, setCurrentImage] = useState<ProcessedImage | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('Preparing your photo…');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnimalIdentification | null>(null);
  const [history, setHistory] = useState<IdentificationHistoryItem[]>(() => loadHistory());

  const runIdentification = useCallback(async (image: ProcessedImage, requestId: number) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let timedOut = false;
    const timeoutTimer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, IDENTIFY_TIMEOUT_MS);

    setIsLoading(true);
    setError(null);
    setResult(null);
    setLoadingStep('Sending photo securely to Gemini AI…');

    const stepTimer = window.setTimeout(() => {
      if (requestIdRef.current === requestId) {
        setLoadingStep('Identifying species, habitat, and diet…');
      }
    }, 1800);

    try {
      const response = await fetch('/api/identify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64: image.uploadBase64,
          mimeType: image.mimeType,
        }),
        signal: controller.signal,
      });

      const rawBody = await response.text();
      let payload: { result?: AnimalIdentification; error?: string } = {};
      if (rawBody) {
        try {
          payload = JSON.parse(rawBody) as { result?: AnimalIdentification; error?: string };
        } catch {
          payload = {};
        }
      }

      if (requestIdRef.current !== requestId) {
        return;
      }

      if (!response.ok) {
        throw new Error(
          payload.error ||
            `The server returned an error (${response.status}) while identifying this photo. Please try again in a moment.`,
        );
      }

      if (!payload.result) {
        throw new Error('We received an empty response from the server. Please try again.');
      }

      setResult(payload.result);

      if (payload.result.isAnimalDetected) {
        const entry: IdentificationHistoryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
          thumbnailDataUrl: image.thumbnailDataUrl,
          result: payload.result,
        };
        setHistory((prev) => {
          const next = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
          saveHistory(next);
          return next;
        });
      }
    } catch (err) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      if (timedOut) {
        setError(
          'Identification timed out before the server responded. Please check your connection and tap Try Again.',
        );
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
        setError(
          'Unable to reach the server right now. Please check your internet connection and try again.',
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred while identifying this photo. Please try again.');
      }
    } finally {
      window.clearTimeout(stepTimer);
      window.clearTimeout(timeoutTimer);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (requestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, []);

  const scrollToResultOnMobile = () => {
    if (window.innerWidth < 1024 && resultAnchorRef.current) {
      resultAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleFileSelected = useCallback(
    async (file: File) => {
      abortControllerRef.current?.abort();
      const requestId = ++requestIdRef.current;

      setActiveSampleId(null);
      setError(null);
      setResult(null);
      setIsLoading(true);
      setLoadingStep('Preparing your photo…');

      try {
        const processed = await processImageFile(file);
        if (requestIdRef.current !== requestId) return;
        setCurrentImage(processed);
        await runIdentification(processed, requestId);
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        setIsLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : 'We could not open this file. Please choose a standard photo (JPG, PNG, or WebP).',
        );
      }
    },
    [runIdentification],
  );

  const handleSelectSample = useCallback(
    async (sample: SamplePhoto) => {
      abortControllerRef.current?.abort();
      const requestId = ++requestIdRef.current;

      setActiveSampleId(sample.id);
      setError(null);
      setResult(null);
      setIsLoading(true);
      setLoadingStep('Loading sample wildlife photo…');

      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const processed = await processSampleImageUrl(sample.imageUrl, sample.label);
        if (requestIdRef.current !== requestId) return;
        setCurrentImage(processed);
        await runIdentification(processed, requestId);
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        setIsLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load the sample photo. Please try uploading your own image.',
        );
      }
    },
    [runIdentification],
  );

  const handleClear = () => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    setCurrentImage(null);
    setActiveSampleId(null);
    setResult(null);
    setError(null);
    setIsLoading(false);
  };

  const handleRetry = () => {
    if (currentImage) {
      const requestId = ++requestIdRef.current;
      void runIdentification(currentImage, requestId);
    }
  };

  const handleTriggerUpload = () => {
    galleryInputRef.current?.click();
  };

  const handleSelectHistory = (item: IdentificationHistoryItem) => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setError(null);
    setActiveSampleId(null);
    setCurrentImage(
      item.thumbnailDataUrl
        ? {
            previewDataUrl: item.thumbnailDataUrl,
            uploadBase64: item.thumbnailDataUrl.split(',')[1] ?? '',
            mimeType: 'image/jpeg',
            thumbnailDataUrl: item.thumbnailDataUrl,
            fileName: `${item.result.commonName}.jpg`,
            fileSizeLabel: 'Saved find',
          }
        : null,
    );
    setResult(item.result);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  // Support pasting an image directly from clipboard (desktop convenience)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleFileSelected(file);
            scrollToResultOnMobile();
            break;
          }
        }
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFileSelected]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF8] text-[#141A15]">
      <Header onTriggerUpload={handleTriggerUpload} hasHistory={history.length > 0} />

      <main id="identify" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-10 lg:px-8 lg:pt-12">
        {/* Primary 2-column balanced workspace on desktop, single-column stack on mobile */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch lg:gap-8">
          <div className="lg:col-span-5 flex flex-col">
            <PhotoUploadPanel
              galleryInputRef={galleryInputRef}
              cameraInputRef={cameraInputRef}
              previewUrl={currentImage?.previewDataUrl ?? null}
              fileName={currentImage?.fileName ?? null}
              fileSizeLabel={currentImage?.fileSizeLabel ?? null}
              isLoading={isLoading}
              onFileSelected={(file) => {
                void handleFileSelected(file);
              }}
              onClear={handleClear}
              onReidentify={handleRetry}
              canReidentify={Boolean(currentImage?.uploadBase64)}
            />
          </div>

          <div ref={resultAnchorRef} className="lg:col-span-7 flex flex-col scroll-mt-20">
            <IdentificationResult
              isLoading={isLoading}
              loadingStep={loadingStep}
              error={error}
              result={result}
              onRetry={handleRetry}
              onChooseAnother={handleTriggerUpload}
              canRetry={Boolean(currentImage?.uploadBase64)}
            />
          </div>
        </div>

        <SampleGallery
          samples={SAMPLE_PHOTOS}
          activeSampleId={activeSampleId}
          disabled={isLoading}
          onSelectSample={(sample) => {
            void handleSelectSample(sample);
          }}
        />

        <RecentFinds
          items={history}
          onSelect={handleSelectHistory}
          onClearHistory={handleClearHistory}
        />

        {/* Calm editorial How It Works section */}
        <section id="how-it-works" className="scroll-mt-20 mt-14 border-t border-[#E2E6DF] pt-12 sm:mt-16">
          <h2 className="font-serif text-2xl font-semibold text-[#141A15] sm:text-3xl">
            How it works
          </h2>

          <ol className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-3">
            <li>
              <p className="font-serif text-sm font-medium text-[#14532D] tabular-nums">01.</p>
              <h3 className="mt-2 text-base font-semibold text-[#141A15]">
                Choose or snap a photo
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#526056]">
                Upload a saved picture from your computer or phone gallery, or open your phone camera
                directly outdoors.
              </p>
            </li>
            <li>
              <p className="font-serif text-sm font-medium text-[#14532D] tabular-nums">02.</p>
              <h3 className="mt-2 text-base font-semibold text-[#141A15]">
                Secure AI identification
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#526056]">
                Your photo is resized for fast upload and analyzed securely on the server with Gemini
                AI to recognize visual features.
              </p>
            </li>
            <li>
              <p className="font-serif text-sm font-medium text-[#14532D] tabular-nums">03.</p>
              <h3 className="mt-2 text-base font-semibold text-[#141A15]">
                Read your field guide
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#526056]">
                Explore the animal&apos;s common name, scientific name, habitat, food habits, and
                interesting facts in clear everyday language.
              </p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="border-t border-[#E2E6DF] bg-[#F9FAF8]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-[#647368] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span className="font-serif text-sm font-medium text-[#141A15]">
            Animal Identifier AI
          </span>
          <span>
            AI identifications are for educational reference · Always observe wildlife safely from a distance.
          </span>
        </div>
      </footer>
    </div>
  );
}
