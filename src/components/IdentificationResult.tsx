import { useEffect, useState } from 'react';
import { AlertCircle, Check, Copy, Loader2, RefreshCw, SearchX, Upload } from 'lucide-react';
import type { AnimalIdentification } from '../types/animal';

interface IdentificationResultProps {
  isLoading: boolean;
  loadingStep: string;
  error: string | null;
  result: AnimalIdentification | null;
  onRetry: () => void;
  onChooseAnother: () => void;
  canRetry: boolean;
}

export function IdentificationResult({
  isLoading,
  loadingStep,
  error,
  result,
  onRetry,
  onChooseAnother,
  canRetry,
}: IdentificationResultProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [result]);

  const handleCopyNotes = async () => {
    if (!result || !result.isAnimalDetected) return;

    const lines = [
      `${result.commonName} (${result.scientificName})`,
      `${result.animalGroup} · ${result.conservationStatus}`,
      '',
      result.shortSummary,
      '',
      `Habitat: ${result.habitat}`,
      result.geographicRange ? `Range: ${result.geographicRange}` : '',
      '',
      `Food Habits (${result.dietType}): ${result.foodHabits}`,
      '',
      'Interesting Facts:',
      ...result.interestingFacts.map((fact, idx) => `${idx + 1}. ${fact}`),
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be restricted in some mobile WebViews; ignore gracefully
    }
  };

  if (isLoading) {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        className="flex flex-col justify-center rounded-2xl border border-[#E2E6DF] bg-white p-6 sm:p-8"
      >
        <div className="flex items-center gap-3 text-[#14532D]">
          <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">{loadingStep}</span>
        </div>

        <p className="mt-3 font-serif text-2xl font-semibold text-[#141A15] sm:text-3xl">
          Examining your photo
        </p>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#526056]">
          Looking closely at markings, shape, and natural surroundings to prepare your field guide entry.
        </p>

        <div className="mt-8 space-y-5 border-t border-[#ECEFE9] pt-6" aria-hidden="true">
          <div className="space-y-2.5">
            <div className="h-3.5 w-24 rounded bg-[#ECEFE9] animate-pulse" />
            <div className="h-4 w-full rounded bg-[#F2F4F0] animate-pulse" />
            <div className="h-4 w-5/6 rounded bg-[#F2F4F0] animate-pulse" />
          </div>
          <div className="space-y-2.5">
            <div className="h-3.5 w-28 rounded bg-[#ECEFE9] animate-pulse" />
            <div className="h-4 w-full rounded bg-[#F2F4F0] animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-[#F2F4F0] animate-pulse" />
          </div>
          <div className="space-y-2.5">
            <div className="h-3.5 w-32 rounded bg-[#ECEFE9] animate-pulse" />
            <div className="h-4 w-11/12 rounded bg-[#F2F4F0] animate-pulse" />
            <div className="h-4 w-3/4 rounded bg-[#F2F4F0] animate-pulse" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        aria-live="assertive"
        className="flex flex-col justify-center rounded-2xl border border-[#E5C9C5] bg-[#FDF8F7] p-6 sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#E5C9C5] text-[#991B1B]">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>

        <h2 className="mt-5 font-serif text-2xl font-semibold text-[#141A15]">
          We could not identify this photo
        </h2>

        <p className="mt-2.5 max-w-prose text-sm leading-relaxed text-[#4B3A38] sm:text-base">
          {error}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#166534] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Try Again</span>
            </button>
          )}

          <button
            type="button"
            onClick={onChooseAnother}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4C3C0] bg-white px-5 py-2.5 text-sm font-medium text-[#141A15] transition-colors duration-150 hover:bg-[#F7F1F0] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            <Upload className="h-4 w-4 shrink-0 text-[#526056]" aria-hidden="true" />
            <span>Choose Another Photo</span>
          </button>
        </div>
      </section>
    );
  }

  if (result && !result.isAnimalDetected) {
    return (
      <section
        aria-live="polite"
        className="flex flex-col justify-center rounded-2xl border border-[#E2E6DF] bg-white p-6 sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F7F3] border border-[#E2E6DF] text-[#526056]">
          <SearchX className="h-5 w-5" aria-hidden="true" />
        </div>

        <h2 className="mt-5 font-serif text-2xl font-semibold text-[#141A15] sm:text-3xl">
          No animal spotted in this photo
        </h2>

        <p className="mt-3 max-w-prose text-sm leading-relaxed text-[#425046] sm:text-base">
          {result.notAnimalMessage ||
            'We did not see a clear animal in this image. Try uploading a photo where the animal is well lit and easy to spot.'}
        </p>

        <div className="mt-6 border-t border-[#ECEFE9] pt-5">
          <p className="text-xs font-medium text-[#526056]">Tips for a clear match</p>
          <ul className="mt-2.5 space-y-1.5 text-sm text-[#526056]">
            <li>Center the animal in the frame with clear natural light.</li>
            <li>Avoid heavy motion blur or extreme zoom from far away.</li>
          </ul>
        </div>

        <div className="mt-7">
          <button
            type="button"
            onClick={onChooseAnother}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#166534] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Try Another Photo</span>
          </button>
        </div>
      </section>
    );
  }

  if (result && result.isAnimalDetected) {
    return (
      <article
        aria-live="polite"
        className="flex flex-col rounded-2xl border border-[#E2E6DF] bg-white p-6 sm:p-8"
      >
        {/* Unboxed field guide metadata line — zero pills */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#526056]">
          <span>{result.animalGroup}</span>
          {result.conservationStatus && (
            <>
              <span aria-hidden="true">·</span>
              <span>{result.conservationStatus}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{result.confidence} confidence</span>
        </div>

        {/* Common & Scientific Name */}
        <h2 className="mt-2.5 font-serif text-3xl font-semibold tracking-tight text-[#141A15] sm:text-4xl text-balance">
          {result.commonName}
        </h2>
        <p className="mt-1 font-serif text-lg italic text-[#526056] sm:text-xl">
          {result.scientificName}
        </p>

        {result.shortSummary && (
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-[#2D3830] sm:text-base">
            {result.shortSummary}
          </p>
        )}

        {/* Structured Field Guide Details */}
        <dl className="mt-7 divide-y divide-[#ECEFE9] border-t border-[#ECEFE9]">
          <div className="py-5">
            <dt className="text-xs font-semibold text-[#14532D]">Habitat</dt>
            <dd className="mt-2 max-w-prose text-sm leading-relaxed text-[#2D3830] sm:text-[15px]">
              <p>{result.habitat}</p>
              {result.geographicRange && (
                <p className="mt-2 text-xs text-[#647368]">
                  Geographic range: {result.geographicRange}
                </p>
              )}
            </dd>
          </div>

          <div className="py-5">
            <dt className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold text-[#14532D]">
              <span>Food Habits</span>
              {result.dietType && (
                <>
                  <span aria-hidden="true" className="text-[#9AA69D]">
                    ·
                  </span>
                  <span className="font-medium text-[#526056]">{result.dietType}</span>
                </>
              )}
            </dt>
            <dd className="mt-2 max-w-prose text-sm leading-relaxed text-[#2D3830] sm:text-[15px]">
              {result.foodHabits}
            </dd>
          </div>

          {result.interestingFacts.length > 0 && (
            <div className="pt-5">
              <dt className="text-xs font-semibold text-[#14532D]">Interesting Facts</dt>
              <dd className="mt-3">
                <ol className="space-y-3">
                  {result.interestingFacts.map((fact, index) => (
                    <li
                      key={`${index}-${fact.slice(0, 20)}`}
                      className="flex gap-3 text-sm leading-relaxed text-[#2D3830] sm:text-[15px]"
                    >
                      <span className="shrink-0 font-serif text-sm font-medium text-[#7B8B7F] tabular-nums">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      <span className="max-w-prose">{fact}</span>
                    </li>
                  ))}
                </ol>
              </dd>
            </div>
          )}
        </dl>

        {/* Bottom Actions */}
        <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-[#ECEFE9] pt-5">
          <button
            type="button"
            onClick={onChooseAnother}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#166534] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Identify Another Animal</span>
          </button>

          <button
            type="button"
            onClick={handleCopyNotes}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD3C7] bg-white px-4 py-2.5 text-sm font-medium text-[#141A15] transition-colors duration-150 hover:bg-[#F2F4F0] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
                <span>Copied Notes</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0 text-[#526056]" aria-hidden="true" />
                <span>Copy Field Notes</span>
              </>
            )}
          </button>
        </div>
      </article>
    );
  }

  // Default welcome state before any photo is selected
  return (
    <section className="flex flex-col justify-between rounded-2xl border border-[#E2E6DF] bg-white p-6 sm:p-8">
      <div>
        <p className="text-xs font-medium text-[#526056]">
          Natural History Field Guide · Powered by Gemini AI
        </p>

        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#141A15] sm:text-4xl lg:text-[42px] lg:leading-[1.12] text-balance">
          Identify any animal from a single photo
        </h1>

        <p className="mt-4 max-w-prose text-sm leading-relaxed text-[#526056] sm:text-base">
          Spot a bird in your backyard, a wild creature on a hike, or an unfamiliar marine species?
          Upload a photo from your phone or computer to get an instant, easy-to-read field guide entry.
        </p>
      </div>

      <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[#ECEFE9] pt-6 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold text-[#141A15]">Common &amp; Scientific Name</dt>
          <dd className="mt-1 text-sm leading-relaxed text-[#526056]">
            Recognizable everyday name paired with its official Latin classification.
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#141A15]">Natural Habitat</dt>
          <dd className="mt-1 text-sm leading-relaxed text-[#526056]">
            Where the species thrives and the regions around the world it calls home.
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#141A15]">Food Habits</dt>
          <dd className="mt-1 text-sm leading-relaxed text-[#526056]">
            Diet type and how it hunts, forages, or grazes in the wild.
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#141A15]">Interesting Facts</dt>
          <dd className="mt-1 text-sm leading-relaxed text-[#526056]">
            Memorable traits, behaviors, and surprising biological adaptations.
          </dd>
        </div>
      </dl>
    </section>
  );
}
