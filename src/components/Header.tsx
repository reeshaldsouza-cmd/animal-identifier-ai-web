import { Upload } from 'lucide-react';

interface HeaderProps {
  onTriggerUpload: () => void;
  hasHistory: boolean;
}

export function Header({ onTriggerUpload, hasHistory }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6DF] bg-[#F9FAF8]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6 lg:px-8">
        <a
          href="#identify"
          className="font-serif text-lg font-semibold tracking-tight text-[#141A15] whitespace-nowrap shrink-0 sm:text-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 rounded-sm"
        >
          Animal Identifier AI
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526056]"
        >
          <a
            href="#identify"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#141A15] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm"
          >
            Identify
          </a>
          <a
            href="#samples"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#141A15] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm"
          >
            Sample Photos
          </a>
          {hasHistory && (
            <a
              href="#recent"
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#141A15] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm"
            >
              Recent Finds
            </a>
          )}
          <a
            href="#how-it-works"
            className="whitespace-nowrap shrink-0 py-1 hover:text-[#141A15] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm"
          >
            How It Works
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#166534] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
