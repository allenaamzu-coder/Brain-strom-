import type { GameId } from '../types/game';
import { SafeArtwork } from './SafeArtwork';

interface GamePreviewVisualProps {
  gameId: GameId;
  artworkPath?: string;
  artworkAlt?: string;
  className?: string;
}

export function GamePreviewVisual({
  gameId,
  artworkPath,
  artworkAlt = '',
  className = 'w-full aspect-[4/3]',
}: GamePreviewVisualProps) {
  if (artworkPath) {
    return (
      <SafeArtwork
        src={artworkPath}
        alt={artworkAlt}
        fallbackId={gameId}
        className={className}
      />
    );
  }

  // Bespoke minimalist editorial preview boards for games without photography
  if (gameId === 'number-flow') {
    return (
      <div
        className={`arena-grid-bg bg-[#ECEFF3] flex items-center justify-center p-6 ${className}`}
        aria-hidden="true"
      >
        <div className="bg-white border border-[#D8DDE6] rounded-xl px-6 py-5 shadow-xs flex flex-col items-center gap-3 w-full max-w-[220px]">
          <div className="font-mono text-2xl font-semibold text-[#14181F] tracking-tight tabular-nums">
            7 × ? = 56
          </div>
          <div className="grid grid-cols-3 gap-1.5 w-full">
            {['6', '8', '9'].map((n, i) => (
              <div
                key={n}
                className={`h-8 rounded-md font-mono text-sm font-semibold flex items-center justify-center border ${
                  i === 1
                    ? 'bg-[#2B50EC] border-[#2B50EC] text-white'
                    : 'bg-[#F4F5F7] border-[#E2E5EA] text-[#14181F]'
                }`}
              >
                {n}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // echo-match geometric N-back preview
  return (
    <div
      className={`arena-grid-bg bg-[#ECEFF3] flex items-center justify-center p-6 ${className}`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-3">
        <div className="w-14 h-16 bg-white/80 border border-[#D8DDE6] rounded-xl flex items-center justify-center">
          <svg width="26" height="26" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="32" fill="#2B50EC" />
          </svg>
        </div>
        <div className="w-14 h-16 bg-white/60 border border-[#E2E5EA] rounded-xl flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 100 100">
            <polygon points="50,16 84,80 16,80" fill="#0D7A5F" />
          </svg>
        </div>
        <div className="w-16 h-20 bg-white border-2 border-[#2B50EC] rounded-xl flex items-center justify-center shadow-xs">
          <svg width="32" height="32" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="32" fill="#2B50EC" />
          </svg>
        </div>
      </div>
    </div>
  );
}
