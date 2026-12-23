import React, { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  Check,
  Images,
  Layers,
  RefreshCw,
  Scan,
  Sparkles,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import type { MealSlot } from '../../types/calothrix';

export type ScannerMode = 'food' | 'label' | 'barcode';

export interface ScannedFoodResult {
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

interface MealScannerModalProps {
  open: boolean;
  initialMode?: ScannerMode;
  slot: MealSlot;
  onSlotChange: (slot: MealSlot) => void;
  onClose: () => void;
  onLogResult: (targetSlot: MealSlot, items: ScannedFoodResult[]) => void;
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

const SCAN_PRESETS: Record<ScannerMode, ScannedFoodResult[][]> = {
  food: [
    [
      {
        name: 'Grilled chicken bowl with rice & greens',
        serving: '1 bowl (380 g)',
        kcal: 540,
        protein: 42,
        carbs: 52,
        fat: 16,
        fibre: 6,
      },
    ],
    [
      {
        name: 'Paneer tikka & whole wheat roti',
        serving: '1 plate (320 g)',
        kcal: 485,
        protein: 26,
        carbs: 44,
        fat: 22,
        fibre: 5,
      },
    ],
    [
      {
        name: 'Greek yogurt berry & oat parfait',
        serving: '1 bowl (260 g)',
        kcal: 315,
        protein: 21,
        carbs: 41,
        fat: 7,
        fibre: 6,
      },
    ],
  ],
  label: [
    [
      {
        name: 'Nutrition label · High-protein Greek yogurt',
        serving: '170 g (1 cup)',
        kcal: 140,
        protein: 18,
        carbs: 7,
        fat: 4,
        fibre: 0,
      },
    ],
    [
      {
        name: 'Nutrition label · Rolled oats',
        serving: '45 g (1/2 cup)',
        kcal: 170,
        protein: 6,
        carbs: 29,
        fat: 3,
        fibre: 4,
      },
    ],
  ],
  barcode: [
    [
      {
        name: 'Amul Masti Spiced Buttermilk',
        serving: '200 ml pack',
        kcal: 76,
        protein: 3,
        carbs: 6,
        fat: 4,
        fibre: 0,
      },
    ],
    [
      {
        name: 'Epigamia Natural Greek Yogurt',
        serving: '90 g cup',
        kcal: 92,
        protein: 8,
        carbs: 6,
        fat: 4,
        fibre: 0,
      },
    ],
    [
      {
        name: 'Whey Protein Isolate (Chocolate)',
        serving: '1 scoop (32 g)',
        kcal: 124,
        protein: 26,
        carbs: 2,
        fat: 1,
        fibre: 0,
      },
    ],
  ],
};

function BarcodeBarsIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 6v12" />
      <path d="M7.5 6v12" />
      <path d="M11 6v12" />
      <path d="M14.5 6v12" />
      <path d="M17.5 6v12" />
      <path d="M20 6v12" />
    </svg>
  );
}

export function MealScannerModal({
  open,
  initialMode = 'food',
  slot,
  onSlotChange,
  onClose,
  onLogResult,
}: MealScannerModalProps) {
  const [mode, setMode] = useState<ScannerMode>(initialMode);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [flashOn, setFlashOn] = useState(false);
  const [slotMenuOpen, setSlotMenuOpen] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [detectedItems, setDetectedItems] = useState<ScannedFoodResult[] | null>(null);
  const [presetCursor, setPresetCursor] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slotMenuContainerRef = useRef<HTMLDivElement>(null);
  const centerSlotButtonRef = useRef<HTMLButtonElement>(null);
  const analyzeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setUploadedPhotoUrl(null);
    setCapturedImageUrl(null);
    setDetectedItems(null);
    setAnalyzing(false);
    setSlotMenuOpen(false);
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (slotMenuOpen) {
          setSlotMenuOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', onEsc, true);
    return () => document.removeEventListener('keydown', onEsc, true);
  }, [open, slotMenuOpen, onClose]);

  useEffect(() => {
    if (!slotMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        slotMenuContainerRef.current &&
        !slotMenuContainerRef.current.contains(e.target as Node) &&
        !centerSlotButtonRef.current?.contains(e.target as Node)
      ) {
        setSlotMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [slotMenuOpen]);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live camera unavailable in this browser. Tap shutter or Photos to scan.');
        setCameraActive(false);
        return;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraError(null);
        setCameraActive(true);
      } catch {
        if (!cancelled) {
          setCameraError('Camera preview off — use Photos or tap shutter to test scan.');
          setCameraActive(false);
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (analyzeTimerRef.current) {
        window.clearTimeout(analyzeTimerRef.current);
      }
    };
  }, [open, facingMode]);

  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const caps = track.getCapabilities?.() as { torch?: boolean } | undefined;
    if (caps?.torch) {
      track
        .applyConstraints({
          advanced: [{ torch: flashOn } as MediaTrackConstraintSet],
        })
        .catch(() => undefined);
    }
  }, [flashOn]);

  if (!open) return null;

  const activeSlotLabel = SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Lunch';

  const runDetection = (photoOverride?: string | null) => {
    if (analyzing) return;

    let frameUrl = photoOverride ?? uploadedPhotoUrl ?? null;
    if (!frameUrl && videoRef.current && cameraActive && videoRef.current.videoWidth > 0) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          frameUrl = canvas.toDataURL('image/jpeg', 0.85);
        }
      } catch {
        frameUrl = null;
      }
    }

    if (frameUrl) {
      setCapturedImageUrl(frameUrl);
    }

    setAnalyzing(true);
    setDetectedItems(null);

    if (analyzeTimerRef.current) {
      window.clearTimeout(analyzeTimerRef.current);
    }

    analyzeTimerRef.current = window.setTimeout(() => {
      const pool = SCAN_PRESETS[mode];
      const next = pool[presetCursor % pool.length];
      setPresetCursor((c) => c + 1);
      setDetectedItems(next);
      setAnalyzing(false);
    }, 650);
  };

  const handlePhotoPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPhotoUrl(reader.result);
        setMode('food');
        runDetection(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRetake = () => {
    setCapturedImageUrl(null);
    setUploadedPhotoUrl(null);
    setDetectedItems(null);
    setAnalyzing(false);
  };

  const modeHint =
    mode === 'food'
      ? 'Center your meal inside the frame'
      : mode === 'label'
      ? 'Align the nutrition facts panel inside the frame'
      : 'Align the product barcode inside the frame';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calothrix meal scanner"
      className="fixed inset-0 z-50 bg-black text-white flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Hidden Photo Library Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoPicked}
        className="hidden"
      />

      {/* Camera / Uploaded Image / Studio Ambient Backdrop */}
      <div className="absolute inset-0 bg-[#121317]">
        {capturedImageUrl || uploadedPhotoUrl ? (
          <img
            src={capturedImageUrl ?? uploadedPhotoUrl ?? ''}
            alt="Captured meal preview"
            className="w-full h-full object-cover"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              cameraActive ? 'opacity-100' : 'opacity-0'
            } ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          />
        )}

        {!cameraActive && !capturedImageUrl && !uploadedPhotoUrl && (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(194,232,70,0.12),rgba(18,19,23,0.96)_70%)] flex flex-col items-center justify-center px-8 text-center pointer-events-none">
            <p className="font-body text-xs text-white/60 max-w-[240px]">
              {cameraError ?? 'Starting camera…'}
            </p>
          </div>
        )}

        {/* Screen flash pulse */}
        {flashOn && !cameraActive && (
          <div className="absolute inset-0 bg-white/10 pointer-events-none" />
        )}

        {/* Subtle Top & Bottom Scrims */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 via-black/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />
      </div>

      {/* Top Overlay Header */}
      <header className="relative z-20 px-5 pt-[max(1rem,env(safe-area-inset-top))] flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/65 active:scale-95 transition-all"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Brand Title + Active Meal Slot */}
        <div className="flex flex-col items-center text-center">
          <span className="font-headline text-xl font-bold tracking-tight text-white drop-shadow-sm">
            Calothrix
          </span>
          <button
            ref={centerSlotButtonRef}
            type="button"
            onClick={() => setSlotMenuOpen((prev) => !prev)}
            className="mt-0.5 px-2.5 py-0.5 rounded-full font-label text-xs font-medium text-white/90 hover:bg-white/15 transition-colors"
          >
            {activeSlotLabel}
          </button>
        </div>

        {/* Top-Right Meal Picker Button */}
        <div ref={slotMenuContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setSlotMenuOpen((prev) => !prev)}
            aria-expanded={slotMenuOpen}
            aria-haspopup="listbox"
            aria-label="Select meal slot"
            className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/65 active:scale-95 transition-all"
          >
            <Layers className="w-5 h-5" aria-hidden="true" />
          </button>

          {slotMenuOpen && (
            <div
              role="listbox"
              aria-label="Select meal"
              className="absolute right-0 top-full mt-2 w-[min(11rem,calc(100vw-2rem))] rounded-2xl bg-white border border-black/10 p-1.5 shadow-2xl flex flex-col gap-0.5 z-30"
            >
              {SLOT_OPTIONS.map((opt) => {
                const isSelected = opt.slot === slot;
                return (
                  <button
                    key={opt.slot}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSlotChange(opt.slot);
                      setSlotMenuOpen(false);
                    }}
                    className={`rounded-xl px-3 py-2.5 flex items-center justify-between text-left font-label text-sm transition-colors ${
                      isSelected
                        ? 'bg-[#F3F4F6] text-[#141619] font-semibold'
                        : 'bg-white text-[#141619] font-medium hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check className="w-4 h-4 text-[#141619]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* Center Viewfinder Frame */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 sm:px-8 pointer-events-none">
        <div
          className={`relative w-full transition-all duration-200 ${
            mode === 'barcode'
              ? 'max-w-[min(300px,80vw)] h-36 sm:h-44'
              : 'max-w-[min(260px,68vw)] sm:max-w-[300px] aspect-square sm:aspect-[4/4.3]'
          }`}
        >
          {/* 4 Rounded Corner Brackets matching reference */}
          <span className="absolute top-0 left-0 w-12 h-12 border-t-[3.5px] border-l-[3.5px] border-white rounded-tl-[26px]" />
          <span className="absolute top-0 right-0 w-12 h-12 border-t-[3.5px] border-r-[3.5px] border-white rounded-tr-[26px]" />
          <span className="absolute bottom-0 left-0 w-12 h-12 border-b-[3.5px] border-l-[3.5px] border-white rounded-bl-[26px]" />
          <span className="absolute bottom-0 right-0 w-12 h-12 border-b-[3.5px] border-r-[3.5px] border-white rounded-br-[26px]" />

          {/* Barcode Horizontal Aim Line */}
          {mode === 'barcode' && !detectedItems && (
            <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-0.5 bg-brand-lime/90 shadow-[0_0_12px_#C2E846]" />
          )}

          {/* Scanning Pulse Overlay */}
          {analyzing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35 rounded-[26px] backdrop-blur-[1px]">
              <Sparkles className="w-6 h-6 text-brand-lime animate-pulse" aria-hidden="true" />
              <span className="font-label text-xs font-semibold text-white">
                Analyzing {mode === 'barcode' ? 'barcode' : mode === 'label' ? 'label' : 'meal'}…
              </span>
            </div>
          )}
        </div>

        {!detectedItems && !analyzing && (
          <p className="mt-4 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md font-label text-[11px] font-medium text-white/85 text-center">
            {modeHint}
          </p>
        )}
      </div>

      {/* Detected Result Sheet OR Bottom Controls */}
      <div className="relative z-20 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-8 flex flex-col gap-3.5 sm:gap-5 max-w-md w-full mx-auto">
        {detectedItems ? (
          <div className="max-h-[55dvh] overflow-y-auto rounded-3xl bg-[#1B1D22]/95 backdrop-blur-md border border-white/15 p-4 flex flex-col gap-3.5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-brand-lime text-[#16171B] flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="font-title text-sm font-semibold text-white">
                  Scan ready for {activeSlotLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetake}
                className="font-label text-xs font-semibold text-white/75 hover:text-white"
              >
                Retake
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {detectedItems.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-white truncate">
                      {item.name}
                    </span>
                    <span className="font-body text-xs text-white/70">
                      {item.serving} · {item.protein}g P · {item.carbs}g C · {item.fat}g F
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-macro-calories tabular-nums shrink-0">
                    {item.kcal} kcal
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRetake}
                className="min-h-11 px-4 rounded-full border border-white/20 text-white font-label text-xs font-semibold hover:bg-white/10 transition-colors"
              >
                Scan again
              </button>
              <button
                type="button"
                onClick={() => onLogResult(slot, detectedItems)}
                className="flex-1 min-h-11 px-5 rounded-full bg-brand-lime text-[#16171B] font-label text-sm font-semibold flex items-center justify-center hover:brightness-95 active:scale-[0.99] transition-all"
              >
                Log to {activeSlotLabel}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 4 Scan Mode Selector Cards matching screenshot */}
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5" role="tablist" aria-label="Scanner modes">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'food'}
                onClick={() => setMode('food')}
                className={`rounded-2xl py-2.5 sm:py-3 px-1 flex flex-col items-center justify-center gap-1.5 backdrop-blur-md transition-all active:scale-95 ${
                  mode === 'food'
                    ? 'bg-black/65 border-2 border-white text-white shadow-lg'
                    : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
                }`}
              >
                <Scan className="w-6 h-6" aria-hidden="true" />
                <span className="font-label text-[11px] min-[380px]:text-xs font-semibold whitespace-nowrap">
                  Food Scan
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'label'}
                onClick={() => setMode('label')}
                className={`rounded-2xl py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 backdrop-blur-md transition-all active:scale-95 ${
                  mode === 'label'
                    ? 'bg-black/65 border-2 border-white text-white shadow-lg'
                    : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
                }`}
              >
                <AlignJustify className="w-6 h-6" aria-hidden="true" />
                <span className="font-label text-[11px] min-[380px]:text-xs font-semibold whitespace-nowrap">
                  Label
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'barcode'}
                onClick={() => setMode('barcode')}
                className={`rounded-2xl py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 backdrop-blur-md transition-all active:scale-95 ${
                  mode === 'barcode'
                    ? 'bg-black/65 border-2 border-white text-white shadow-lg'
                    : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
                }`}
              >
                <BarcodeBarsIcon className="w-6 h-6" />
                <span className="font-label text-[11px] min-[380px]:text-xs font-semibold whitespace-nowrap">
                  Barcode
                </span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-2xl py-3 px-1.5 flex flex-col items-center justify-center gap-1.5 bg-black/45 border border-white/15 text-white/85 backdrop-blur-md hover:bg-black/60 transition-all active:scale-95"
              >
                <Images className="w-6 h-6" aria-hidden="true" />
                <span className="font-label text-[11px] min-[380px]:text-xs font-semibold whitespace-nowrap">
                  Photos
                </span>
              </button>
            </div>

            {/* Bottom Camera Controls: Flash / Shutter / Flip Camera */}
            <div className="flex items-center justify-around px-4 pt-1">
              <button
                type="button"
                onClick={() => setFlashOn((prev) => !prev)}
                aria-pressed={flashOn}
                aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors active:scale-95 ${
                  flashOn ? 'text-brand-lime bg-white/15' : 'text-white hover:bg-white/10'
                }`}
              >
                {flashOn ? (
                  <Zap className="w-6 h-6 fill-current" aria-hidden="true" />
                ) : (
                  <ZapOff className="w-6 h-6" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => runDetection()}
                disabled={analyzing}
                aria-label="Capture and scan"
                className="w-[74px] h-[74px] rounded-full border-[4px] border-white p-1 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-70"
              >
                <span className="w-full h-full rounded-full bg-white block" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                aria-label="Switch camera"
                className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-colors"
              >
                <RefreshCw className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
