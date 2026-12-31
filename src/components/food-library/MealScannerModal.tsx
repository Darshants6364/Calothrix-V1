import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  AlertCircle,
  AlignJustify,
  Check,
  Images,
  Keyboard,
  Layers,
  Loader2,
  RefreshCw,
  Scan,
  Sparkles,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { apiUrl, isNativeApiMissing } from '../../utils/apiUrl';
import { getAuthHeaders } from '../../services/accountService';
import type { MealSlot } from '../../types/calothrix';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import { isAllowedImageFile } from '../../utils/recipeMedia';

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

export interface CompletedScanResult {
  slot: MealSlot;
  mode: ScannerMode;
  name: string;
  brand: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  ingredientsSummary?: string;
  imageUrl?: string;
  verified: boolean;
  items: ScannedFoodResult[];
}

interface MealScannerModalProps {
  open: boolean;
  initialMode?: ScannerMode;
  slot: MealSlot;
  onSlotChange: (slot: MealSlot) => void;
  onClose: () => void;
  onScanComplete: (result: CompletedScanResult) => void;
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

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

type BrowserBarcodeDetector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

function createBarcodeDetector(): BrowserBarcodeDetector | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => BrowserBarcodeDetector;
    }
  ).BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'],
    });
  } catch {
    try {
      return new Ctor();
    } catch {
      return null;
    }
  }
}

function extractBarcodeDigits(raw?: string | null): string | null {
  const digits = (raw ?? '').replace(/[^\d]/g, '');
  return digits.length >= 6 && digits.length <= 18 ? digits : null;
}

let sharedZxingReader: BrowserMultiFormatReader | null = null;

function getZxingBarcodeReader(): BrowserMultiFormatReader {
  if (!sharedZxingReader) {
    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.ITF,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    sharedZxingReader = new BrowserMultiFormatReader(hints);
  }
  return sharedZxingReader;
}

function decodeBarcodeFromCanvas(canvas: HTMLCanvasElement): string | null {
  const reader = getZxingBarcodeReader();
  try {
    const result = reader.decodeFromCanvas(canvas);
    return extractBarcodeDigits(result?.getText());
  } catch {
    return null;
  }
}

function resizeDataUrl(
  src: string,
  maxSide: number,
  quality: number
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(src);
    img.onload = () => {
      let width = img.width || maxSide;
      let height = img.height || maxSide;
      if (width > maxSide || height > maxSide) {
        if (width >= height) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = src;
  });
}

function captureVideoFrame(video: HTMLVideoElement, maxSide = 820, quality = 0.82): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  let width = video.videoWidth;
  let height = video.videoHeight;
  if (width > maxSide || height > maxSide) {
    if (width >= height) {
      height = Math.round((height * maxSide) / width);
      width = maxSide;
    } else {
      width = Math.round((width * maxSide) / height);
      height = maxSide;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

async function detectBarcodeInDataUrl(dataUrl: string): Promise<string | null> {
  const detector = createBarcodeDetector();
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = async () => {
      if (detector) {
        try {
          const results = await detector.detect(img);
          for (const r of results) {
            const digits = extractBarcodeDigits(r.rawValue);
            if (digits) {
              resolve(digits);
              return;
            }
          }
        } catch {
          // Fall back to ZXing
        }
      }

      try {
        const maxSide = 1400;
        let width = img.naturalWidth || img.width || maxSide;
        let height = img.naturalHeight || img.height || maxSide;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const direct = decodeBarcodeFromCanvas(canvas);
          if (direct) {
            resolve(direct);
            return;
          }
          // Try rotated 90 degrees for vertically framed barcodes in photo uploads
          const rotCanvas = document.createElement('canvas');
          rotCanvas.width = canvas.height;
          rotCanvas.height = canvas.width;
          const rotCtx = rotCanvas.getContext('2d');
          if (rotCtx) {
            rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
            rotCtx.rotate(Math.PI / 2);
            rotCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
            const rotated = decodeBarcodeFromCanvas(rotCanvas);
            if (rotated) {
              resolve(rotated);
              return;
            }
          }
        }
      } catch {
        // Ignore decode failure
      }
      resolve(null);
    };
    img.src = dataUrl;
  });
}

export function MealScannerModal({
  open,
  initialMode = 'food',
  slot,
  onSlotChange,
  onClose,
  onScanComplete,
}: MealScannerModalProps) {
  const [mode, setMode] = useState<ScannerMode>(initialMode);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [flashOn, setFlashOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [slotMenuOpen, setSlotMenuOpen] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualBarcodeOpen, setManualBarcodeOpen] = useState(false);
  const [manualBarcodeText, setManualBarcodeText] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slotMenuContainerRef = useRef<HTMLDivElement>(null);
  const centerSlotButtonRef = useRef<HTMLButtonElement>(null);
  const isMountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const modeRef = useRef<ScannerMode>(mode);
  modeRef.current = mode;
  const slotRef = useRef<MealSlot>(slot);
  slotRef.current = slot;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setFlashOn(false);
      return;
    }
    setMode(initialMode);
    setFlashOn(false);
    setPreviewImageUrl(null);
    setAnalyzing(false);
    setScanError(null);
    setSlotMenuOpen(false);
    setManualBarcodeOpen(false);
    setManualBarcodeText('');
    inFlightRef.current = false;
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (slotMenuOpen) {
          setSlotMenuOpen(false);
        } else if (manualBarcodeOpen) {
          setManualBarcodeOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', onEsc, true);
    return () => document.removeEventListener('keydown', onEsc, true);
  }, [open, slotMenuOpen, manualBarcodeOpen, onClose]);

  useAndroidBackHandler(
    open,
    () => {
      if (slotMenuOpen) {
        setSlotMenuOpen(false);
      } else if (manualBarcodeOpen) {
        setManualBarcodeOpen(false);
      } else {
        onClose();
      }
      return true;
    },
    10
  );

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
    const clearVideoStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!open) {
      clearVideoStream();
      setTorchSupported(false);
      setCameraActive(false);
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live camera unavailable in this browser. Pick a photo or enter a barcode.');
        setTorchSupported(false);
        setCameraActive(false);
        return;
      }

      clearVideoStream();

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
        const videoTrack = stream.getVideoTracks()[0];
        const caps = videoTrack?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorchSupported(Boolean(caps?.torch));
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.playsInline = true;
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraError(null);
        setCameraActive(true);
      } catch {
        if (!cancelled) {
          setCameraError('Camera access off — tap Photos below to scan a meal or label image.');
          setTorchSupported(false);
          setCameraActive(false);
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      clearVideoStream();
    };
  }, [open, facingMode]);

  useEffect(() => {
    if (!cameraActive) return;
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
  }, [flashOn, cameraActive]);

  const executeScan = useCallback(
    async (opts: {
      scanMode: ScannerMode;
      rawImageUrl?: string | null;
      barcodeDigits?: string | null;
    }) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setAnalyzing(true);
      setScanError(null);

      try {
        let uploadImage: string | undefined;
        let savedThumb: string | undefined;

        if (opts.rawImageUrl) {
          setPreviewImageUrl(opts.rawImageUrl);
          const aiMaxSide = opts.scanMode === 'food' ? 820 : 1280;
          const aiQuality = opts.scanMode === 'food' ? 0.82 : 0.88;
          const [resizedForAi, resizedThumb] = await Promise.all([
            resizeDataUrl(opts.rawImageUrl, aiMaxSide, aiQuality),
            resizeDataUrl(opts.rawImageUrl, 480, 0.74),
          ]);
          uploadImage = resizedForAi;
          savedThumb = resizedThumb;
        }

        let resolvedBarcode = opts.barcodeDigits?.replace(/[^\d]/g, '') || '';
        if (opts.scanMode === 'barcode' && !resolvedBarcode && (uploadImage || opts.rawImageUrl)) {
          const detected = await detectBarcodeInDataUrl(uploadImage || opts.rawImageUrl!);
          if (detected) {
            resolvedBarcode = detected;
          }
        }

        if (isNativeApiMissing()) {
          setScanError('Native AI server URL is not configured. Rebuild with VITE_API_BASE_URL set.');
          return;
        }

        const headers = await getAuthHeaders();
        const res = await fetch(apiUrl('/api/food/scan'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            mode: opts.scanMode,
            imageBase64: uploadImage,
            barcode: resolvedBarcode || undefined,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          source?: string;
          barcode?: string;
          productImageUrl?: string;
          meal?: {
            name: string;
            brand: string;
            serving: string;
            kcal: number;
            protein: number;
            carbs: number;
            fat: number;
            fibre: number;
            ingredientsSummary?: string;
            items?: ScannedFoodResult[];
          };
        };

        if (!isMountedRef.current) return;

        if (!res.ok || !payload.meal) {
          setScanError(
            payload.error ||
              'Could not analyze that image. Try capturing a clearer shot or choosing another photo.'
          );
          return;
        }

        const m = payload.meal;
        const items =
          Array.isArray(m.items) && m.items.length > 0
            ? m.items
            : [
                {
                  name: m.name,
                  serving: m.serving,
                  kcal: m.kcal,
                  protein: m.protein,
                  carbs: m.carbs,
                  fat: m.fat,
                  fibre: m.fibre,
                },
              ];

        const finalImage =
          opts.scanMode === 'barcode'
            ? payload.productImageUrl || savedThumb || undefined
            : savedThumb || payload.productImageUrl || undefined;

        onScanComplete({
          slot: slotRef.current,
          mode: opts.scanMode,
          name: m.name,
          brand: m.brand,
          serving: m.serving,
          kcal: m.kcal,
          protein: m.protein,
          carbs: m.carbs,
          fat: m.fat,
          fibre: m.fibre,
          ingredientsSummary: m.ingredientsSummary || undefined,
          imageUrl: finalImage,
          verified: payload.source === 'openfoodfacts' || opts.scanMode === 'label',
          items,
        });
      } catch {
        if (isMountedRef.current) {
          setScanError('Unable to connect to Calothrix AI scanner right now. Please try again.');
        }
      } finally {
        inFlightRef.current = false;
        if (isMountedRef.current) {
          setAnalyzing(false);
        }
      }
    },
    [onScanComplete]
  );

  // Live barcode polling (native BarcodeDetector with ZXing fallback for iOS/Safari/Firefox)
  useEffect(() => {
    if (!open || mode !== 'barcode' || !cameraActive || analyzing || manualBarcodeOpen || previewImageUrl) {
      return;
    }
    const detector = createBarcodeDetector();
    const scratchCanvas = document.createElement('canvas');

    let stopped = false;
    const timer = window.setInterval(async () => {
      const video = videoRef.current;
      if (stopped || inFlightRef.current || !video || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }
      try {
        let digits: string | null = null;
        if (detector) {
          const codes = await detector.detect(video);
          for (const code of codes) {
            digits = extractBarcodeDigits(code.rawValue);
            if (digits) break;
          }
        }
        if (!digits) {
          const maxSide = 960;
          let width = video.videoWidth;
          let height = video.videoHeight;
          if (width > maxSide || height > maxSide) {
            if (width >= height) {
              height = Math.round((height * maxSide) / width);
              width = maxSide;
            } else {
              width = Math.round((width * maxSide) / height);
              height = maxSide;
            }
          }
          scratchCanvas.width = Math.max(1, width);
          scratchCanvas.height = Math.max(1, height);
          const ctx = scratchCanvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, scratchCanvas.width, scratchCanvas.height);
            digits = decodeBarcodeFromCanvas(scratchCanvas);
          }
        }
        if (digits && !stopped && !inFlightRef.current) {
          const frame = captureVideoFrame(video, 1280, 0.88);
          void executeScan({
            scanMode: 'barcode',
            rawImageUrl: frame,
            barcodeDigits: digits,
          });
        }
      } catch {
        // Ignore single-frame detection errors
      }
    }, 450);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [open, mode, cameraActive, analyzing, manualBarcodeOpen, previewImageUrl, executeScan]);

  if (!open) return null;

  const activeSlotLabel = SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Lunch';

  const handleCaptureClick = () => {
    if (analyzing) return;

    if (previewImageUrl) {
      void executeScan({
        scanMode: mode,
        rawImageUrl: previewImageUrl,
      });
      return;
    }

    if (videoRef.current && cameraActive && videoRef.current.videoWidth > 0) {
      const maxSide = mode === 'food' ? 820 : 1280;
      const quality = mode === 'food' ? 0.82 : 0.88;
      const frame = captureVideoFrame(videoRef.current, maxSide, quality);
      if (frame) {
        void executeScan({
          scanMode: mode,
          rawImageUrl: frame,
        });
        return;
      }
    }

    if (mode === 'barcode') {
      setManualBarcodeOpen(true);
      return;
    }

    fileInputRef.current?.click();
  };

  const handlePhotoPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      setScanError('Please choose a valid image file (JPG, PNG, WEBP, or HEIC).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setScanError('Selected photo is too large. Please choose an image under 12 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setScanError('Could not read the selected photo.');
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void executeScan({
          scanMode: modeRef.current,
          rawImageUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = manualBarcodeText.replace(/[^\d]/g, '');
    if (digits.length < 6) {
      setScanError('Enter at least 6 barcode digits (e.g. EAN-13 or UPC).');
      return;
    }
    setManualBarcodeOpen(false);
    void executeScan({
      scanMode: 'barcode',
      barcodeDigits: digits,
    });
  };

  const handleResetScan = () => {
    setPreviewImageUrl(null);
    setScanError(null);
    setAnalyzing(false);
    inFlightRef.current = false;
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
      className="fixed inset-0 z-50 h-[100dvh] bg-black text-white flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Hidden Photo Library Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoPicked}
        className="hidden"
      />

      {/* Camera / Captured Image / Studio Ambient Backdrop */}
      <div className="absolute inset-0 bg-[#121317]">
        {previewImageUrl ? (
          <img
            src={previewImageUrl}
            alt="Captured meal preview"
            onError={() => setPreviewImageUrl(null)}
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

        {!cameraActive && !previewImageUrl && (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(194,232,70,0.12),rgba(18,19,23,0.96)_70%)] flex flex-col items-center justify-center px-8 text-center pointer-events-none">
            <p className="font-body text-xs text-white/65 max-w-[240px]">
              {cameraError ?? 'Starting camera…'}
            </p>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none" />
      </div>

      {/* Top Overlay Header */}
      <header className="relative z-20 shrink-0 px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2 flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/65 active:scale-95 transition-all"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center">
          <span className="font-headline text-xl font-bold tracking-tight text-white drop-shadow-sm">
            Calothrix
          </span>
          <button
            ref={centerSlotButtonRef}
            type="button"
            onClick={() => setSlotMenuOpen((prev) => !prev)}
            className="mt-0.5 min-h-[44px] px-3 py-1.5 rounded-full font-label text-xs font-medium text-white/90 hover:bg-white/15 inline-flex items-center transition-colors"
          >
            {activeSlotLabel}
          </button>
        </div>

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
                    className={`min-h-[44px] rounded-xl px-3 py-2.5 flex items-center justify-between text-left font-label text-sm transition-colors ${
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
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-6 sm:px-8 gap-3">
        <div
          className={`relative transition-all duration-200 pointer-events-none ${
            mode === 'barcode'
              ? 'w-[min(300px,80vw)] h-[min(148px,22dvh)]'
              : 'w-[min(250px,64vw,32dvh)] h-[min(265px,68vw,34dvh)]'
          }`}
        >
          <span className="absolute top-0 left-0 w-11 h-11 border-t-[3.5px] border-l-[3.5px] border-white rounded-tl-[24px]" />
          <span className="absolute top-0 right-0 w-11 h-11 border-t-[3.5px] border-r-[3.5px] border-white rounded-tr-[24px]" />
          <span className="absolute bottom-0 left-0 w-11 h-11 border-b-[3.5px] border-l-[3.5px] border-white rounded-bl-[24px]" />
          <span className="absolute bottom-0 right-0 w-11 h-11 border-b-[3.5px] border-r-[3.5px] border-white rounded-br-[24px]" />

          {mode === 'barcode' && !analyzing && (
            <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-0.5 bg-brand-lime/90 shadow-[0_0_12px_#C2E846]" />
          )}

          {analyzing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 rounded-[24px] backdrop-blur-[2px]">
              <Loader2 className="w-6 h-6 text-white animate-spin" aria-hidden="true" />
              <span className="font-label text-xs font-semibold text-white text-center px-3">
                {mode === 'barcode'
                  ? 'Looking up barcode…'
                  : mode === 'label'
                  ? 'Reading nutrition label…'
                  : 'Analyzing meal with AI…'}
              </span>
            </div>
          )}
        </div>

        {!analyzing && !manualBarcodeOpen && (
          <div className="flex flex-col items-center gap-2">
            <p className="px-3 py-1 rounded-md bg-black/45 backdrop-blur-md font-label text-[11px] font-medium text-white/85 text-center">
              {modeHint}
            </p>
            {mode === 'barcode' && (
              <button
                type="button"
                onClick={() => {
                  setScanError(null);
                  setManualBarcodeOpen(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/20 font-label text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-black/75 active:scale-95 transition-all"
              >
                <Keyboard className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                <span>Enter barcode</span>
              </button>
            )}
          </div>
        )}

        {manualBarcodeOpen && !analyzing && (
          <form
            onSubmit={handleManualBarcodeSubmit}
            className="w-full max-w-xs rounded-2xl bg-black/80 backdrop-blur-md border border-white/20 p-3 flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-xs font-semibold text-white">
                Type barcode number
              </span>
              <button
                type="button"
                onClick={() => setManualBarcodeOpen(false)}
                aria-label="Close barcode input"
                className="w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-white/75 hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={manualBarcodeText}
                onChange={(e) => setManualBarcodeText(e.target.value)}
                placeholder="e.g. 8901058851234"
                autoFocus
                className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-white/10 border border-white/20 font-mono text-base sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-brand-lime"
              />
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-brand-lime text-[#16171B] font-label text-xs font-semibold shrink-0 hover:brightness-95 active:scale-95 transition-all"
              >
                Look up
              </button>
            </div>
          </form>
        )}

        {scanError && !analyzing && (
          <div className="w-full max-w-sm rounded-2xl bg-[#1F1616]/95 border border-brand-coral/50 px-3.5 py-2.5 flex items-start gap-2.5 shadow-xl">
            <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-body text-xs text-white/95 leading-snug">{scanError}</p>
            </div>
            <button
              type="button"
              onClick={handleResetScan}
              className="min-h-[44px] px-2.5 -my-1 flex items-center font-label text-xs font-semibold text-white shrink-0 underline underline-offset-2 hover:text-white/80"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Bottom Controls — Guaranteed visible on mobile viewports */}
      <div className="relative z-20 shrink-0 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 flex flex-col gap-3 sm:gap-4 max-w-md w-full mx-auto">
        {previewImageUrl && !analyzing && (
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={handleResetScan}
              className="min-h-[44px] px-4 py-2 rounded-full bg-black/65 border border-white/20 font-label text-xs font-semibold text-white hover:bg-black/80 inline-flex items-center"
            >
              Retake photo
            </button>
          </div>
        )}

        {/* 4 Scan Mode Selector Cards */}
        <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Scanner modes">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'food'}
            onClick={() => {
              setMode('food');
              setManualBarcodeOpen(false);
              setScanError(null);
            }}
            className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 backdrop-blur-md transition-all active:scale-95 ${
              mode === 'food'
                ? 'bg-black/70 border-2 border-white text-white shadow-lg'
                : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
            }`}
          >
            <Scan className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            <span className="font-label text-[11px] font-semibold whitespace-nowrap">
              Food Scan
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'label'}
            onClick={() => {
              setMode('label');
              setManualBarcodeOpen(false);
              setScanError(null);
            }}
            className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 backdrop-blur-md transition-all active:scale-95 ${
              mode === 'label'
                ? 'bg-black/70 border-2 border-white text-white shadow-lg'
                : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
            }`}
          >
            <AlignJustify className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            <span className="font-label text-[11px] font-semibold whitespace-nowrap">
              Label
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'barcode'}
            onClick={() => {
              setMode('barcode');
              setScanError(null);
            }}
            className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 backdrop-blur-md transition-all active:scale-95 ${
              mode === 'barcode'
                ? 'bg-black/70 border-2 border-white text-white shadow-lg'
                : 'bg-black/45 border border-white/15 text-white/85 hover:bg-black/60'
            }`}
          >
            <BarcodeBarsIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="font-label text-[11px] font-semibold whitespace-nowrap">
              Barcode
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScanError(null);
              fileInputRef.current?.click();
            }}
            className="rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-black/45 border border-white/15 text-white/85 backdrop-blur-md hover:bg-black/60 transition-all active:scale-95"
          >
            <Images className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            <span className="font-label text-[11px] font-semibold whitespace-nowrap">
              Photos
            </span>
          </button>
        </div>

        {/* Bottom Camera Controls: Flash / Shutter / Flip Camera */}
        <div className="flex items-center justify-around px-4">
          <button
            type="button"
            disabled={!cameraActive || !torchSupported}
            onClick={() => {
              if (!cameraActive || !torchSupported) return;
              setFlashOn((prev) => !prev);
            }}
            aria-pressed={flashOn}
            aria-label={
              !cameraActive || !torchSupported
                ? 'Flash unavailable on this camera'
                : flashOn
                ? 'Turn flash off'
                : 'Turn flash on'
            }
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed ${
              flashOn && torchSupported ? 'text-white bg-white/25' : 'text-white hover:bg-white/10'
            }`}
          >
            {flashOn && torchSupported ? (
              <Zap className="w-6 h-6 fill-current" aria-hidden="true" />
            ) : (
              <ZapOff className="w-6 h-6" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleCaptureClick}
            disabled={analyzing}
            aria-label="Capture and scan"
            className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full border-[4px] border-white p-1 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-60"
          >
            <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#16171B]">
              {analyzing && <Sparkles className="w-5 h-5" aria-hidden="true" />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFacingMode((prev) => {
                const next = prev === 'environment' ? 'user' : 'environment';
                if (next === 'user') setFlashOn(false);
                return next;
              });
            }}
            aria-label="Switch camera"
            className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-colors"
          >
            <RefreshCw className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
