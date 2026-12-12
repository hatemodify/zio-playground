import { createBrowserRouter, Navigate } from 'react-router-dom';
import { lazy, Suspense, type ComponentType } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import PageLoading from '@/components/ui/PageLoading';
import { loadPage } from '@/lib/page-load-recovery';

function lazyPage(factory: () => Promise<{ default: ComponentType }>) {
  const LazyComponent = lazy(() => loadPage(factory));
  return (
    <Suspense fallback={<PageLoading />}>
      <LazyComponent />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/onboarding',
    element: lazyPage(() => import('./pages/OnboardingPage')),
  },
  {
    element: <AppLayout />,
    children: [
      { path: '/games/quiz', element: <Navigate to="/games" replace /> },
      { path: '/games/speak', element: <Navigate to="/games" replace /> },
      { path: '/games/balloon', element: <Navigate to="/games" replace /> },
      { path: '/games/speed-quiz', element: <Navigate to="/games" replace /> },
      { path: '/games/tap-speed', element: <Navigate to="/games" replace /> },
      { path: '/games/tracing-race', element: <Navigate to="/games" replace /> },
      { path: '/games/addition', element: <Navigate to="/games" replace /> },
      { path: '/games/bubble', element: <Navigate to="/games" replace /> },
      { path: '/games/pattern', element: <Navigate to="/games" replace /> },
      { path: '/games/number-order', element: <Navigate to="/games" replace /> },
      { path: '/games/counting', element: <Navigate to="/games" replace /> },
      { path: '/games/catch-falling', element: <Navigate to="/games" replace /> },
      {
        path: '/',
        element: lazyPage(() => import('./pages/HomePage')),
      },
      {
        path: '/numbers',
        element: lazyPage(() => import('./pages/NumbersListPage')),
      },
      {
        path: '/numbers/:id',
        element: lazyPage(() => import('./pages/NumberLearnPage')),
      },
      {
        path: '/hangul',
        element: lazyPage(() => import('./pages/HangulListPage')),
      },
      {
        path: '/hangul/:id',
        element: lazyPage(() => import('./pages/HangulLearnPage')),
      },
      {
        path: '/english',
        element: lazyPage(() => import('./pages/EnglishListPage')),
      },
      {
        path: '/english/:id',
        element: lazyPage(() => import('./pages/EnglishLearnPage')),
      },
      {
        path: '/shapes',
        element: lazyPage(() => import('./pages/ShapesListPage')),
      },
      {
        path: '/shapes/:id',
        element: lazyPage(() => import('./pages/ShapeLearnPage')),
      },
      {
        path: '/games',
        element: lazyPage(() => import('./pages/GamesListPage')),
      },
      { path: '/games/block-pop', element: lazyPage(() => import('./pages/BlockPopPage')) },
      { path: '/games/vehicle-missions', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/little-market', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/animal-families', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/picture-words', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/pattern-garden', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/word-pictures', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/first-sound', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/position-words', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/daily-routine', element: lazyPage(() => import('./pages/DiscoveryGamePage')) },
      { path: '/games/shape-explorer', element: lazyPage(() => import('./pages/ShapeExplorerGamePage')) },
      { path: '/games/maze', element: lazyPage(() => import('./pages/MazeGamePage')) },
      { path: '/games/tens-ones', element: lazyPage(() => import('./pages/TensOnesGamePage')) },
      { path: '/games/number-bonds', element: lazyPage(() => import('./pages/NumberBondsGamePage')) },
      { path: '/games/listen-find', element: lazyPage(() => import('./pages/ListenFindGamePage')) },
      { path: '/games/clock', element: lazyPage(() => import('./pages/ClockGamePage')) },
      { path: '/games/number-rain', element: lazyPage(() => import('./pages/NumberRainGamePage')) },
      { path: '/games/daruma', element: lazyPage(() => import('./pages/DarumaGamePage')) },
      { path: '/games/juice-math', element: lazyPage(() => import('./pages/JuiceMathGamePage')) },
      { path: '/games/mini-festival', element: lazyPage(() => import('./pages/MiniFestivalGamePage')) },
      { path: '/games/rocket-ride', element: lazyPage(() => import('./pages/RocketRideGamePage')) },
      { path: '/games/motion-poc', element: lazyPage(() => import('./pages/MotionPocPage')) },
      { path: '/games/motion-poc/remote', element: lazyPage(() => import('./pages/RemoteJumpPoc')) },
      { path: '/games/tilt-race', element: lazyPage(() => import('./pages/TiltRacePage')) },
      { path: '/games/cookie-runner', element: lazyPage(() => import('./pages/CookieRunnerPage')) },
      { path: '/games/animal-playground', element: lazyPage(() => import('./pages/AnimalPlaygroundPage')) },
      {
        path: '/games/matching',
        element: lazyPage(() => import('./pages/MatchingGamePage')),
      },
      {
        path: '/games/sorting',
        element: lazyPage(() => import('./pages/SortingGamePage')),
      },
      {
        path: '/games/coloring',
        element: lazyPage(() => import('./pages/ColoringGamePage')),
      },
      {
        path: '/games/shadow',
        element: lazyPage(() => import('./pages/ShadowGamePage')),
      },
      {
        path: '/games/word-builder',
        element: lazyPage(() => import('./pages/WordBuilderGamePage')),
      },
      {
        path: '/games/missing-char',
        element: lazyPage(() => import('./pages/MissingCharGamePage')),
      },
      {
        path: '/games/size-compare',
        element: lazyPage(() => import('./pages/SizeCompareGamePage')),
      },
      {
        path: '/games/odd-one-out',
        element: lazyPage(() => import('./pages/OddOneOutGamePage')),
      },
      {
        path: '/games/memory-sequence',
        element: lazyPage(() => import('./pages/MemorySequenceGamePage')),
      },
      {
        path: '/games/free-draw',
        element: lazyPage(() => import('./pages/FreeDrawGamePage')),
      },
      {
        path: '/games/puzzle',
        element: lazyPage(() => import('./pages/PuzzleGamePage')),
      },
      {
        path: '/games/connect-dots',
        element: lazyPage(() => import('./pages/ConnectDotsGamePage')),
      },
      {
        path: '/games/whack-a-mole',
        element: lazyPage(() => import('./pages/WhackAMoleGamePage')),
      },
      {
        path: '/games/number-compare',
        element: lazyPage(() => import('./pages/NumberCompareGamePage')),
      },
      {
        path: '/games/food-stack',
        element: lazyPage(() => import('./pages/FoodStackGamePage')),
      },
      {
        path: '/stickers',
        element: lazyPage(() => import('./pages/StickersPage')),
      },
      {
        path: '/settings',
        element: lazyPage(() => import('./pages/SettingsPage')),
      },
    ],
  },
]);
