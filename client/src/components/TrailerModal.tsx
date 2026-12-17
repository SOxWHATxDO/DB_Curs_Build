import { useMemo } from 'react';
import { useUI } from '../hooks/useUI';
import { Modal } from './ui/Modal';

function embedUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      const id = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
      if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
      const embed = url.pathname.match(/\/embed\/([\w-]+)/);
      if (embed) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(embed[1])}?rel=0`;
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const id = url.pathname.split('/').filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }

    return null;
  } catch {
    return null;
  }
}

export function TrailerModal() {
  const { trailerUrl, closeTrailer } = useUI();
  const src = useMemo(() => (trailerUrl ? embedUrl(trailerUrl) : null), [trailerUrl]);

  return (
    <Modal open={Boolean(trailerUrl)} onClose={closeTrailer} size="lg" title="Трейлер">
      {src ? (
        <div className="trailer">
          <iframe
            src={src}
            title="Трейлер игры"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : (
        <p className="modal__desc">Ссылка на трейлер недоступна.</p>
      )}
    </Modal>
  );
}
