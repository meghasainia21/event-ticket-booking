import { Ticket } from 'lucide-react';
import { useState } from 'react';

const GRADIENTS: Record<string, string> = {
  concert: 'from-signal to-fuchsia-600',
  sports: 'from-emerald-600 to-teal-800',
  theatre: 'from-rose-700 to-orange-600',
  conference: 'from-slate-700 to-indigo-900',
};

interface Props {
  src: string | null;
  category: string;
  /** Pass "" when the image is decorative (e.g. inside a card whose title already names the event). */
  alt: string;
  className?: string;
}

/**
 * A category-coloured gradient is ALWAYS rendered behind the photo, so the box is never blank
 * while the photo loads, loads slowly, or fails.
 */
export function EventImage({ src, category, alt, className = '' }: Props) {
  const [failed, setFailed] = useState(false);
  const gradient = GRADIENTS[category.toLowerCase()] ?? 'from-ink to-signal';
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${className}`}
      {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
    >
      <Ticket className="absolute inset-0 m-auto h-10 w-10 text-white/60" aria-hidden />
      {src && !failed && (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
