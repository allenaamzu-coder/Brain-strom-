import { useState } from 'react';
import { Grid3X3, Compass, Shapes, Hash, Layers } from 'lucide-react';
import type { GameId } from '../types/game';

interface SafeArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackId?: GameId | 'hero';
}

export function SafeArtwork({ src, alt, className = '', fallbackId = 'hero' }: SafeArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const renderIcon = () => {
      switch (fallbackId) {
        case 'path-memory':
          return <Grid3X3 className="w-8 h-8 text-[#2B50EC]" strokeWidth={1.5} />;
        case 'focus-shift':
          return <Compass className="w-8 h-8 text-[#0D7A5F]" strokeWidth={1.5} />;
        case 'pattern-matrix':
          return <Shapes className="w-8 h-8 text-[#14181F]" strokeWidth={1.5} />;
        case 'number-flow':
          return <Hash className="w-8 h-8 text-[#2B50EC]" strokeWidth={1.5} />;
        case 'echo-match':
          return <Layers className="w-8 h-8 text-[#2B50EC]" strokeWidth={1.5} />;
        default:
          return <Grid3X3 className="w-10 h-10 text-[#2B50EC]" strokeWidth={1.5} />;
      }
    };

    return (
      <div
        className={`arena-grid-bg bg-[#EAEDF2] flex items-center justify-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="p-4 rounded-xl bg-white/80 border border-[#D8DDE6]">{renderIcon()}</div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
