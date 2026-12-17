import React, { useEffect, useRef, useState } from 'react';
import { autoplayFailureMessage, clipStatusLabel, userPlayFailureMessage } from '../soundPlayback';

const WAVE = [0.42, 0.72, 0.48, 0.92, 0.6, 1, 0.55, 0.82, 0.36, 0.74, 0.96, 0.5, 0.86, 0.4, 0.66, 1, 0.46, 0.78, 0.58, 0.9, 0.38, 0.7, 0.98, 0.52, 0.64, 0.84, 0.44, 0.76];

export function formatSoundClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M7 5h3.5v14H7V5zm6.5 0H17v14h-3.5V5z" fill="currentColor" />
    </svg>
  );
}

export function SoundWave({
  progress,
  elapsedMs,
  durationMs,
  canSeek,
  onSeek,
  status,
}: {
  progress: number;
  elapsedMs: number;
  durationMs: number;
  canSeek: boolean;
  onSeek?: (fraction: number) => void;
  status?: string;
}) {
  const fraction = Math.max(0, Math.min(1, progress));
  const seek = (clientX: number, width: number, left: number) => {
    if (!canSeek || !onSeek || width <= 0) return;
    onSeek(Math.max(0, Math.min(1, (clientX - left) / width)));
  };
  return (
    <div className="sound-track">
      <div className="sound-times">
        <span>{formatSoundClock(elapsedMs)}</span>
        {status ? <span className="sound-status">{status}</span> : <span />}
        <span>{formatSoundClock(durationMs)}</span>
      </div>
      <div
        className="sound-wave"
        data-seek={canSeek ? 'on' : 'off'}
        role={canSeek ? 'slider' : 'progressbar'}
        aria-label="Audio progress"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, Math.round(durationMs))}
        aria-valuenow={Math.round(Math.min(durationMs || 0, elapsedMs))}
        tabIndex={canSeek ? 0 : undefined}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          seek(event.clientX, rect.width, rect.left);
        }}
        onKeyDown={(event) => {
          if (!canSeek || !onSeek) return;
          if (event.key === 'ArrowRight') onSeek(Math.min(1, fraction + 0.05));
          if (event.key === 'ArrowLeft') onSeek(Math.max(0, fraction - 0.05));
        }}
      >
        {WAVE.map((height, index) => {
          const played = (index + 1) / WAVE.length <= fraction + 0.001;
          return (
            <span
              key={index}
              className="sound-bar"
              data-played={played ? 'true' : 'false'}
              style={{ height: `${Math.max(18, Math.round(height * 100))}%` }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function SoundPlayButton({
  mode,
  onClick,
}: {
  mode: 'play' | 'pause' | 'resume';
  onClick: () => void;
}) {
  const label = mode === 'pause' ? 'Pause' : mode === 'resume' ? 'Resume' : 'Play';
  return (
    <button type="button" className="sound-play" aria-label={label} onClick={onClick}>
      {mode === 'pause' ? <PauseIcon /> : <PlayIcon />}
    </button>
  );
}

/** Native clip player for challenge and share listening. Practice keeps its own audio engine. */
export function ClipPlayer({
  src,
  autoPlay = false,
  note,
  transcript,
  transcriptOpen = false,
  onToggleTranscript,
  showLabel = 'Show transcript',
  hideLabel = 'Hide transcript',
}: {
  src: string;
  autoPlay?: boolean;
  note?: string | null;
  transcript?: string | null;
  transcriptOpen?: boolean;
  onToggleTranscript?: () => void;
  showLabel?: string;
  hideLabel?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSeek = durationMs > 0;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onTime = () => setElapsedMs(Math.round(audio.currentTime * 1000));
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setDurationMs(Math.round(audio.duration * 1000));
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnd = () => {
      setPlaying(false);
      if (Number.isFinite(audio.duration)) setElapsedMs(Math.round(audio.duration * 1000));
    };
    const onError = () => {
      if (!audio.error) return;
      setPlaying(false);
      setError(userPlayFailureMessage());
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('error', onError);
    if (autoPlay) {
      void audio.play().catch((error: { name?: string }) => {
        const message = autoplayFailureMessage(error, Boolean(audio.error));
        if (message) setError(message);
      });
    }
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('error', onError);
    };
  }, [src, autoPlay]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    if (audio.paused) {
      void audio.play().catch(() => setError(userPlayFailureMessage()));
    } else {
      audio.pause();
    }
  };

  const seek = (fraction: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const next = Math.max(0, Math.min(audio.duration, fraction * audio.duration));
    audio.currentTime = next;
    setElapsedMs(Math.round(next * 1000));
  };

  const restart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    audio.currentTime = 0;
    setElapsedMs(0);
    void audio.play().catch(() => setError(userPlayFailureMessage()));
  };

  return (
    <div className="sound-box">
      <audio ref={audioRef} className="sound-element" src={src} preload="auto" />
      <div className="sound-main">
        <SoundPlayButton mode={playing ? 'pause' : 'play'} onClick={toggle} />
        <SoundWave
          progress={durationMs ? elapsedMs / durationMs : 0}
          elapsedMs={elapsedMs}
          durationMs={durationMs}
          canSeek={canSeek}
          onSeek={seek}
          status={clipStatusLabel({ error, playing, elapsedMs, durationMs })}
        />
      </div>
      <div className="sound-pills">
        <button type="button" className="sound-pill" data-audio="play" onClick={restart}>Replay</button>
        {onToggleTranscript && transcript ? (
          <button
            type="button"
            className="sound-pill"
            data-audio="transcript"
            aria-pressed={transcriptOpen}
            aria-expanded={transcriptOpen}
            onClick={onToggleTranscript}
          >
            {transcriptOpen ? hideLabel : showLabel}
          </button>
        ) : null}
      </div>
      {note ? <p className="sound-note" role="status">{note}</p> : null}
      {error ? <p className="sound-note" role="alert">{error}</p> : null}
      {transcriptOpen && transcript ? <p className="sound-transcript">{transcript}</p> : null}
    </div>
  );
}
