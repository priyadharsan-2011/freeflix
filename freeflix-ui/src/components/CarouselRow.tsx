import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BaseItemDto } from '../api/types';
import { MediaCard } from './MediaCard';

interface CarouselRowProps {
  title: string;
  items: BaseItemDto[];
  landscape?: boolean;
  onSelect: (item: BaseItemDto) => void;
  onPlay?: (item: BaseItemDto) => void;
}

export function CarouselRow({ title, items, landscape = false, onSelect, onPlay }: CarouselRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scroll = (dir: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.78), behavior: 'smooth' });
  };

  return (
    <section>
      <div className="ff-row-header">
        <h2 className="ff-row-title">{title}</h2>
        <div className="ff-row-controls">
          <button type="button" className="ff-icon-btn" onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="ff-icon-btn" onClick={() => scroll(1)} aria-label={`Scroll ${title} right`}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="ff-carousel" ref={scrollerRef}>
        {items.map((item) => (
          <MediaCard key={item.Id} item={item} landscape={landscape} onSelect={onSelect} onPlay={onPlay} />
        ))}
      </div>
    </section>
  );
}
