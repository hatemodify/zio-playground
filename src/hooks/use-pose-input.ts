import { useEffect, useRef, useState } from 'react';
import { PoseClassifier, type Landmark, type PoseAction } from '@/motion/poseClassifier';

type Result = { type: 'ready' | 'error' } | { type: 'pose'; landmarks: Landmark[] };
export function usePoseInput(onMove: (action: PoseAction) => void) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onMove);
  callback.current = onMove;
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'center' | 'ready' | 'return' | 'failed'>('idle');

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let stream: MediaStream | undefined;
    let worker: Worker | undefined;
    let timer = 0;
    let armed = false;
    const camera = video.current!;
    const classifier = new PoseClassifier({ minBodyHeight: 0.25 });
    function stop(failed = false) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      worker?.terminate();
      stream?.getTracks().forEach((t) => t.stop());
      camera.srcObject = null;
      setEnabled(false);
      setStatus(failed ? 'failed' : 'idle');
    }
    function visibility() {
      if (document.hidden) stop();
    }
    async function capture() {
      if (closed) return;
      try {
        const bitmap = await createImageBitmap(camera);
        if (closed) {
          bitmap.close();
          return;
        }
        worker!.postMessage({ type: 'frame', bitmap, capturedAt: performance.now() }, [bitmap]);
        timer = window.setTimeout(() => stop(true), 5000);
      } catch {
        stop(true);
      }
    }
    async function start() {
      setStatus('loading');
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      camera.srcObject = stream;
      await camera.play();
      if (closed) return;
      worker = new Worker(new URL('../motion/pose.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = () => stop(true);
      worker.onmessage = ({ data }: MessageEvent<Result>) => {
        if (closed) return;
        clearTimeout(timer);
        if (data.type === 'error') {
          stop(true);
          return;
        }
        if (data.type === 'pose') {
          const pose = classifier.update(data.landmarks, performance.now());
          if (!pose.bodyDetected || pose.calibrationProgress < 1) {
            armed = false;
            setStatus('center');
          } else if (
            pose.state === 'STANDING' &&
            Math.abs(pose.centerDeltaX) < 0.065 &&
            Math.abs(pose.hipDeltaY) < 0.055
          ) {
            armed = true;
            setStatus('ready');
          } else if (armed && pose.action !== 'NONE') {
            armed = false;
            setStatus('return');
            callback.current(pose.action);
          }
        }
        timer = window.setTimeout(capture, 35);
      };
      timer = window.setTimeout(() => stop(true), 30000);
      worker.postMessage({
        type: 'init',
        childMode: true,
        baseUrl: new URL(import.meta.env.BASE_URL, location.href).href,
      });
    }
    document.addEventListener('visibilitychange', visibility);
    void start().catch(() => stop(true));
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      stop();
    };
  }, [enabled]);
  return { video, status, enabled, setEnabled };
}
