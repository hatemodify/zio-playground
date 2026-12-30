import { Component, useEffect, useLayoutEffect, useRef, type ReactNode, type ErrorInfo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import TopBar from './TopBar';
import BottomNav from './BottomNav';
import ErrorFallback from './ErrorFallback';
import { useSession } from '@/hooks/use-session';
import { useLandscapeTablet } from '@/hooks/use-media-query';
import { soundManager } from '@/lib/sound-manager';
import { playScene } from '@/data/play-scenes';
import { cn } from '@/lib/cn';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/** Destinations the bottom nav already reaches; everything else is a page to come back from. */
const TAB_PATHS = ['/', '/numbers', '/hangul', '/english', '/shapes', '/games'];

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  resetErrorBoundary = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error ?? undefined}
          resetErrorBoundary={this.resetErrorBoundary}
        />
      );
    }
    return this.props.children;
  }
}

export default function AppLayout() {
  useSession();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  // The tab shell stays mounted. A jump deep into a long list must not hide the next lesson.
  useLayoutEffect(() => {
    if (/^\/(numbers|english|hangul)(\/|$)/.test(pathname)) main.current?.scrollTo(0, 0);
  }, [pathname]);
  const gameId = pathname.match(/^\/games\/([^/]+)\/?$/)?.[1];
  const scene = gameId ? playScene(gameId) : undefined;
  const isLandscape = useLandscapeTablet();
  useEffect(() => () => soundManager.stopVoice(), [pathname]);
  const showBack = !TAB_PATHS.includes(pathname.replace(/(.)\/$/, '$1'));

  // iOS Safari and Android WebViews keep the AudioContext muted until it's
  // resumed from a real user gesture. Spend the app's first tap on it.
  const unlockedRef = useRef(false);
  useEffect(() => {
    const unlock = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;

      soundManager.unlock();

      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('touchstart', unlock);
      document.removeEventListener('click', unlock);
    };

    document.addEventListener('pointerdown', unlock);
    document.addEventListener('touchstart', unlock);
    document.addEventListener('click', unlock);

    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('touchstart', unlock);
      document.removeEventListener('click', unlock);
    };
  }, []);

  return (
    <div
      className={cn(
        // h-dvh, not min-h-dvh: <main> needs a definite height, otherwise a child
        // sized from its parent (the drawing canvas) and a parent sized from its
        // child grow each other without bound. Long pages scroll inside <main>.
        'mx-auto flex h-dvh bg-bg-cream',
        isLandscape ? 'max-w-none flex-row' : 'max-w-[1024px] flex-col',
      )}
    >
      {!isLandscape && <TopBar showBack={showBack} />}
      {isLandscape && <BottomNav landscape />}
      <main ref={main} data-game={scene ? gameId : undefined} style={scene?.style} className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        {isLandscape && <TopBar compact showBack={showBack} />}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      {!isLandscape && <BottomNav />}
    </div>
  );
}
