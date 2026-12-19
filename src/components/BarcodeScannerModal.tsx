"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
}

export function BarcodeScannerModal({
  open,
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const { dict } = useMunshi();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [cameraSupported, setCameraSupported] = useState(true);

  useEffect(() => {
    if (!open) return;

    let stream: MediaStream | null = null;
    let rafId: number | null = null;
    let cancelled = false;

    const startCamera = async () => {
      const DetectorCtor = typeof window !== "undefined" ? window.BarcodeDetector : undefined;
      if (
        !DetectorCtor ||
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraSupported(false);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const detector = new DetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"],
        });

        const scanLoop = async () => {
          if (cancelled) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const codes = await detector.detect(videoRef.current);
              const first = codes.find((c) => c.rawValue && c.rawValue.trim().length > 0);
              if (first?.rawValue) {
                onDetected(first.rawValue.trim());
                onClose();
                return;
              }
            } catch {
              // Keep polling on transient frame errors
            }
          }
          rafId = requestAnimationFrame(scanLoop);
        };
        rafId = requestAnimationFrame(scanLoop);
      } catch {
        setCameraSupported(false);
      }
    };

    setCameraSupported(true);
    setManualCode("");
    void startCamera();

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(manualCode.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-gray-900">
            <Camera className="w-5 h-5 text-blue-900" />
            <span>{dict.barcode.modalTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-gray-100 text-gray-700"
            aria-label={dict.barcode.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {cameraSupported ? (
            <div className="space-y-2">
              <div className="rounded-2xl overflow-hidden bg-black aspect-video relative">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-8 top-1/2 h-0.5 bg-amber-400/80" />
              </div>
              <p className="text-xs text-gray-600 text-center">
                {dict.barcode.cameraHint}
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
              {dict.barcode.unsupportedHint}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.barcode.manualLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={dict.barcode.manualPlaceholder}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl border border-gray-300 font-bold text-gray-700"
              >
                {dict.barcode.closeBtn}
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold"
              >
                {dict.barcode.useCodeBtn}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
