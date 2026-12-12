import { useEffect } from 'react';
import { setScreensaverActive, useScreensaverStore } from '../../state/screensaverStore';

/** Tiny frames are plenty to see someone walk up, and cheap to compare. */
const W = 64;
const H = 48;
const SAMPLE_MS = 250;
/** Auto-exposure settles after the camera starts; ignore movement until then. */
const WARMUP_MS = 1500;
/** A pixel "moved" when its brightness changes by more than this (0–255), after removing global brightness shifts. */
const PIXEL_DELTA = 28;
/** Share of moved pixels that counts as movement, and how many samples in a row it must hold. */
const MOVED_SHARE = 0.03;
const HITS_TO_WAKE = 2;

/** Grayscale, with the frame's mean subtracted so a photo change lighting the room doesn't count as movement. */
const lumaFrame = (rgba: Uint8ClampedArray): Float32Array => {
  const out = new Float32Array(W * H);
  let sum = 0;
  for (let i = 0; i < out.length; i++) {
    const v = 0.299 * (rgba[i * 4] ?? 0) + 0.587 * (rgba[i * 4 + 1] ?? 0) + 0.114 * (rgba[i * 4 + 2] ?? 0);
    out[i] = v;
    sum += v;
  }
  const mean = sum / out.length;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) - mean;
  return out;
};

const movedShare = (a: Float32Array, b: Float32Array): number => {
  let moved = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > PIXEL_DELTA) moved++;
  return moved / a.length;
};

/**
 * While the screensaver shows, watches the device's front camera (the color
 * one; the Windows Hello IR sensor isn't available to apps) and ends the
 * screensaver when someone moves in front of it. The camera is on only while
 * the screensaver is; frames are compared in memory and never leave the device.
 */
export function useCameraWake(): void {
  const active = useScreensaverStore((s) => s.active);
  const enabled = useScreensaverStore((s) => s.cameraWake);

  useEffect(() => {
    if (!active || !enabled || !navigator.mediaDevices?.getUserMedia) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 5 } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        video.srcObject = stream;
        await video.play();
      } catch (err: unknown) {
        console.warn('[screensaver] camera wake unavailable', err);
        return;
      }
      const started = Date.now();
      let prev: Float32Array | null = null;
      let hits = 0;
      timer = setInterval(() => {
        if (!ctx || video.readyState < 2) return;
        ctx.drawImage(video, 0, 0, W, H);
        const frame = lumaFrame(ctx.getImageData(0, 0, W, H).data);
        const share = prev ? movedShare(prev, frame) : 0;
        prev = frame;
        if (Date.now() - started < WARMUP_MS) return;
        hits = share >= MOVED_SHARE ? hits + 1 : 0;
        if (hits >= HITS_TO_WAKE) setScreensaverActive(false);
      }, SAMPLE_MS);
    })();

    return () => {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    };
  }, [active, enabled]);
}
