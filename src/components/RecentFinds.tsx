import { Trash2 } from 'lucide-react';
import type { IdentificationHistoryItem } from '../types/animal';

interface RecentFindsProps {
  items: IdentificationHistoryItem[];
  onSelect: (item: IdentificationHistoryItem) => void;
  onClearHistory: () => void;
}

function formatTimeAgo(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function RecentFinds({ items, onSelect, onClearHistory }: RecentFindsProps) {
  if (items.length === 0) return null;

  return (
    <section id="recent" className="scroll-mt-20 pt-14 sm:pt-16">
      <div className="flex items-end justify-between gap-4 border-b border-[#E2E6DF] pb-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#141A15] sm:text-3xl">
            Recent finds
          </h2>
          <p className="mt-1 text-sm text-[#526056]">
            Saved locally on this device so you can revisit recent identifications.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-medium text-[#526056] hover:text-[#991B1B] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-lg"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Clear history</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-[#E2E6DF] bg-white p-3.5 text-left transition-colors duration-150 hover:border-[#B8C4B6] hover:bg-[#FAFBF9] active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#ECEFE9]">
              {item.thumbnailDataUrl ? (
                <img
                  src={item.thumbnailDataUrl}
                  alt={item.result.commonName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-base font-semibold text-[#526056]">
                  {item.result.commonName.charAt(0)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-base font-semibold text-[#141A15]">
                {item.result.commonName}
              </p>
              <p className="truncate font-serif text-xs italic text-[#526056]">
                {item.result.scientificName}
              </p>
              <p className="mt-1 text-xs text-[#647368] tabular-nums">
                {item.result.animalGroup} · {formatTimeAgo(item.timestamp)}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
