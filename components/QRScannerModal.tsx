import React, { useRef, useState, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { X, Camera, Upload } from 'lucide-react';

interface QRScannerModalProps {
  onClose: () => void;
  onChestDetected: (chestNumber: string) => void;
}

const QRScannerModal: React.FC<QRScannerModalProps> = ({ onClose, onChestDetected }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'scanning' | 'error' | 'unsupported'>('starting');
  const [cameraErrorMsg, setCameraErrorMsg] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);

  const extractChestFromQR = useCallback((rawText: string): string | null => {
    const trimmed = rawText.trim();
    try {
      const url = new URL(trimmed);
      const param = url.searchParams.get('chest') || url.searchParams.get('participant');
      if (param) return param.trim();

      const hash = url.hash;
      if (hash.includes('chest=')) {
        const match = hash.match(/chest=([^&]+)/);
        if (match) return decodeURIComponent(match[1]).trim();
      }
      if (hash.startsWith('#p/') || hash.startsWith('#participant/')) {
        const part = hash.split('/')[1];
        if (part) return decodeURIComponent(part).trim();
      }
    } catch {
      // Not a full URL
    }

    if (/^[A-Za-z0-9]{1,15}$/.test(trimmed)) {
      return trimmed;
    }

    const chestMatch = trimmed.match(/chest=([^&\s]+)/i);
    return chestMatch ? decodeURIComponent(chestMatch[1]).trim() : null;
  }, []);

  const decodeImageData = useCallback((imageData: ImageData): string | null => {
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });
    return code ? code.data : null;
  }, []);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('unsupported');
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraState('scanning');

        const scanFrame = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < video.HAVE_ENOUGH_DATA) {
            rafRef.current = requestAnimationFrame(scanFrame);
            return;
          }
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            rafRef.current = requestAnimationFrame(scanFrame);
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const raw = decodeImageData(imageData);
          if (raw) {
            const chest = extractChestFromQR(raw);
            if (chest) {
              stopCamera();
              onChestDetected(chest);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err: any) {
        if (!cancelled) {
          setCameraState('error');
          setCameraErrorMsg(
            err?.name === 'NotAllowedError'
              ? 'Camera permission denied. Please allow camera access in your browser settings, or use the gallery upload below.'
              : 'Could not start camera. Use the gallery upload below.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [stopCamera, decodeImageData, extractChestFromQR, onChestDetected]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setIsReadingFile(true);
    try {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load image'));
        img.src = objectUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(objectUrl);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const raw = decodeImageData(imageData);
      if (raw) {
        const chest = extractChestFromQR(raw);
        if (chest) {
          stopCamera();
          onChestDetected(chest);
          return;
        }
        setUploadError('QR code found but no chest number could be read. Make sure this is a participant chest card QR.');
      } else {
        setUploadError('No QR code detected in this image. Please try a clearer, well-lit photo.');
      }
    } catch {
      setUploadError('Could not read the image. Please try a different photo.');
    } finally {
      setIsReadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm bg-white dark:bg-zinc-900 rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-3">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                Participant Portal
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-zinc-900 dark:text-white">Scan Your QR Code</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Point your camera at the QR on your chest card
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all flex-shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="relative mx-6 mb-3 rounded-2xl overflow-hidden bg-zinc-950 aspect-square flex items-center justify-center">
          <video
            ref={videoRef}
            className={`w-full h-full object-cover ${cameraState === 'scanning' || cameraState === 'starting' ? 'block' : 'hidden'}`}
            muted
            playsInline
            autoPlay
          />

          {cameraState === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-zinc-950">
              <Camera size={32} className="animate-pulse opacity-60" />
              <span className="text-xs font-semibold opacity-60">Starting camera…</span>
            </div>
          )}

          {cameraState === 'scanning' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-52 h-52 relative">
                <div className="absolute top-0 left-0 w-10 h-10 border-t-[3px] border-l-[3px] border-emerald-400 rounded-tl-xl" />
                <div className="absolute top-0 right-0 w-10 h-10 border-t-[3px] border-r-[3px] border-emerald-400 rounded-tr-xl" />
                <div className="absolute bottom-0 left-0 w-10 h-10 border-b-[3px] border-l-[3px] border-emerald-400 rounded-bl-xl" />
                <div className="absolute bottom-0 right-0 w-10 h-10 border-b-[3px] border-r-[3px] border-emerald-400 rounded-br-xl" />
                <div
                  className="absolute left-2 right-2 h-0.5 bg-emerald-400/80 rounded-full"
                  style={{ animation: 'qrScan 2s ease-in-out infinite' }}
                />
              </div>
              <div className="absolute bottom-3 left-0 right-0 text-center">
                <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">Scanning…</span>
              </div>
            </div>
          )}

          {(cameraState === 'error' || cameraState === 'unsupported') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-zinc-950">
              <Camera size={36} className="text-zinc-600" />
              <p className="text-xs text-zinc-400 leading-relaxed">
                {cameraState === 'unsupported'
                  ? 'Camera not available in this browser. Use the gallery upload below.'
                  : cameraErrorMsg}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 mx-6 mb-3">
          <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">or upload QR image</span>
          <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <div className="px-6 pb-6 space-y-2">
          <label
            className={`flex items-center justify-center gap-2.5 w-full py-3.5 rounded-2xl border-2 border-dashed text-xs font-semibold cursor-pointer transition-all ${
              isReadingFile
                ? 'border-emerald-400 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20'
                : 'border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:border-emerald-500 hover:text-emerald-600 dark:hover:border-emerald-500 dark:hover:text-emerald-400'
            }`}
          >
            <Upload size={15} />
            {isReadingFile ? 'Reading QR code…' : 'Choose from Gallery / Files'}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
              disabled={isReadingFile}
            />
          </label>
          {uploadError && (
            <p className="text-xs text-rose-500 font-semibold text-center px-2">{uploadError}</p>
          )}
        </div>

        <style>{`
          @keyframes qrScan {
            0%   { top: 8px;  opacity: 1; }
            48%  { top: calc(100% - 10px); opacity: 1; }
            50%  { opacity: 0; }
            52%  { top: 8px; opacity: 0; }
            54%  { opacity: 1; }
            100% { top: calc(100% - 10px); opacity: 1; }
          }
        `}</style>
      </div>
    </div>
  );
};

export default QRScannerModal;
