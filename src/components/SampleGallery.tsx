import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { SamplePhoto } from '../types/animal';

interface SampleGalleryProps {
  samples: SamplePhoto[];
  activeSampleId: string | null;
  disabled: boolean;
  onSelectSample: (sample: SamplePhoto) => void;
}

function SampleCard({
  sample,
  isActive,
  disabled,
  onSelect,
}: {
  sample: SamplePhoto;
  isActive: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 ${
        isActive ? 'border-[#14532D] ring-1 ring-[#14532D]' : 'border-[#E2E6DF] hover:border-[#B8C4B6]'
      }`}
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECEFE9]">
        {!imgError ? (
          <img
            src={sample.imageUrl}
            alt={sample.alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EEF2EC] to-[#E2E8DF] p-4 text-center text-[#526056]">
            <ImageIcon className="h-6 w-6 text-[#7B8B7F]" aria-hidden="true" />
            <span className="mt-2 text-xs font-medium">{sample.label}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col px-4 py-3.5">
        <span className="text-sm font-semibold text-[#141A15]">{sample.label}</span>
        <span className="mt-0.5 text-xs text-[#647368]">
          {sample.regionHint} · Tap to identify
        </span>
      </div>
    </button>
  );
}

export function SampleGallery({
  samples,
  activeSampleId,
  disabled,
  onSelectSample,
}: SampleGalleryProps) {
  return (
    <section id="samples" className="scroll-mt-20 pt-14 sm:pt-16">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#141A15] sm:text-3xl">
            Try a sample wildlife photo
          </h2>
          <p className="mt-1.5 text-sm text-[#526056]">
            No photo handy right now? Tap any specimen below to test live Gemini AI identification.
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
        {samples.map((sample) => (
          <SampleCard
            key={sample.id}
            sample={sample}
            isActive={activeSampleId === sample.id}
            disabled={disabled}
            onSelect={() => onSelectSample(sample)}
          />
        ))}
      </div>
    </section>
  );
}
