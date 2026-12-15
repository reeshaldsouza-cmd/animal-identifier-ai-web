import { useState } from 'react';
import type { DragEvent, RefObject } from 'react';
import { Camera, ImagePlus, RotateCcw, Upload } from 'lucide-react';

interface PhotoUploadPanelProps {
  galleryInputRef: RefObject<HTMLInputElement | null>;
  cameraInputRef: RefObject<HTMLInputElement | null>;
  previewUrl: string | null;
  fileName: string | null;
  fileSizeLabel: string | null;
  isLoading: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
  onReidentify: () => void;
  canReidentify: boolean;
}

export function PhotoUploadPanel({
  galleryInputRef,
  cameraInputRef,
  previewUrl,
  fileName,
  fileSizeLabel,
  isLoading,
  onFileSelected,
  onClear,
  onReidentify,
  canReidentify,
}: PhotoUploadPanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      setPreviewBroken(false);
      onFileSelected(droppedFile);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setPreviewBroken(false);
      onFileSelected(selectedFile);
    }
    // Reset input value so selecting the exact same file twice still fires onChange on iOS/Android
    e.target.value = '';
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#E2E6DF] bg-white p-5 sm:p-6">
      {/* Hidden native inputs for full mobile & desktop compatibility */}
      <input
        ref={galleryInputRef}
        id="animal-photo-upload"
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Choose an animal photo from your device"
      />
      <input
        ref={cameraInputRef}
        id="animal-camera-capture"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Take a photo of an animal with your camera"
      />

      {!previewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-5 py-10 text-center transition-colors duration-150 sm:min-h-[380px] sm:px-8 sm:py-12 ${
            isDragging
              ? 'border-[#14532D] bg-[#14532D]/5'
              : 'border-[#CBD3C7] bg-[#F5F7F3] hover:border-[#8FA191]'
          }`}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-[#E2E6DF] text-[#14532D]">
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
          </div>

          <h2 className="mt-5 font-serif text-xl font-semibold text-[#141A15] sm:text-2xl text-balance">
            Select or take an animal photo
          </h2>

          <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#526056]">
            Choose any photo from your phone or computer, drag and drop an image here, or paste from your clipboard.
          </p>

          <div className="mt-7 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-5 py-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#166534] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Choose Photo</span>
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CBD3C7] bg-white px-5 py-3 text-sm font-medium text-[#141A15] transition-colors duration-150 hover:bg-[#F2F4F0] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
            >
              <Camera className="h-4 w-4 shrink-0 text-[#526056]" aria-hidden="true" />
              <span>Take Photo</span>
            </button>
          </div>

          <p className="mt-6 text-xs text-[#647368]">
            JPG, PNG, WebP, or HEIC · Up to 15 MB
          </p>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="flex flex-1 flex-col"
        >
          <div
            className={`relative overflow-hidden rounded-xl bg-[#F2F4F0] border transition-colors duration-150 ${
              isDragging ? 'border-[#14532D]' : 'border-[#E2E6DF]'
            }`}
          >
            <div className="aspect-[4/3] w-full flex items-center justify-center">
              {!previewBroken ? (
                <img
                  src={previewUrl}
                  alt={fileName ? `Selected animal photo: ${fileName}` : 'Selected animal photo'}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewBroken(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center text-[#526056]">
                  <ImagePlus className="h-8 w-8 text-[#7B8B7F]" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-[#141A15]">
                    Photo ready for identification
                  </p>
                  <p className="mt-1 text-xs text-[#647368]">
                    Preview is unavailable for this format in your browser, but Gemini AI can still analyze it.
                  </p>
                </div>
              )}
            </div>

            {isLoading && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#141A15]/10 backdrop-blur-[1px] transition-opacity duration-200"
              />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#647368]">
            <span className="truncate max-w-[240px] sm:max-w-[280px]">
              {fileName || 'Selected photo'}
            </span>
            {fileSizeLabel && <span className="tabular-nums shrink-0">{fileSizeLabel}</span>}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#CBD3C7] bg-white px-4 py-2.5 text-sm font-medium text-[#141A15] transition-colors duration-150 hover:bg-[#F2F4F0] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
            >
              <Upload className="h-4 w-4 shrink-0 text-[#526056]" aria-hidden="true" />
              <span>Change Photo</span>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#CBD3C7] bg-white px-4 py-2.5 text-sm font-medium text-[#141A15] transition-colors duration-150 hover:bg-[#F2F4F0] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
            >
              <Camera className="h-4 w-4 shrink-0 text-[#526056]" aria-hidden="true" />
              <span>Take Photo</span>
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 pt-3 border-t border-[#ECEFE9]">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClear}
              className="min-h-[40px] px-2 text-sm font-medium text-[#526056] hover:text-[#141A15] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-lg"
            >
              Remove photo
            </button>

            {canReidentify && (
              <button
                type="button"
                disabled={isLoading}
                onClick={onReidentify}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3 text-sm font-medium text-[#14532D] hover:text-[#166534] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-lg"
              >
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Identify Again</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
