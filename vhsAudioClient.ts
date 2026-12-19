const clips = new Map<string, Promise<string>>();

export function vhsTapeAudioPath(tapeId: string, lineIndex: number): string {
  return `/api/vhs-tape-audio?tapeId=${encodeURIComponent(tapeId)}&lineIndex=${lineIndex}`;
}

/** Object URL for one curated line. A second play reuses the blob already downloaded. */
export function loadVhsLineAudio(tapeId: string, lineIndex: number): Promise<string> {
  const key = `${tapeId}:${lineIndex}`;
  const cached = clips.get(key);
  if (cached) return cached;
  const pending = fetch(vhsTapeAudioPath(tapeId, lineIndex)).then(async (response) => {
    if (!response.ok) throw new Error('tape audio unavailable');
    const type = response.headers.get('content-type') || '';
    if (!type.includes('audio/')) throw new Error('tape audio unavailable');
    const blob = await response.blob();
    if (blob.size < 64) throw new Error('tape audio empty');
    return URL.createObjectURL(blob);
  }).catch((error) => {
    clips.delete(key);
    throw error;
  });
  clips.set(key, pending);
  return pending;
}

export function measureAudioMs(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    const done = (ms: number) => {
      audio.removeAttribute('src');
      audio.load();
      resolve(ms);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const seconds = audio.duration;
      if (!Number.isFinite(seconds) || seconds <= 0) {
        reject(new Error('tape duration missing'));
        return;
      }
      done(Math.round(seconds * 1000));
    };
    audio.onerror = () => reject(new Error('tape audio unreadable'));
    audio.src = url;
  });
}
