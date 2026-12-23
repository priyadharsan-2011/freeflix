import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Cast,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api, authHeaderValue, formatTime, secondsToTicks } from '../api/client';
import type { BaseItemDto, MediaSourceInfo, MediaStream, SessionInfo } from '../api/types';

interface VideoPlayerProps {
  userId: string;
  item: BaseItemDto;
  initialStartSeconds?: number;
  defaultQuality?: string;
  onClose: () => void;
}

const QUALITY_OPTIONS = [
  { id: 'direct', label: 'Original (Direct Play)', maxBitrate: 0, maxHeight: 0 },
  { id: '1080p', label: '1080p Full HD (8 Mbps)', maxBitrate: 8_000_000, maxHeight: 1080 },
  { id: '720p', label: '720p HD (4 Mbps)', maxBitrate: 4_000_000, maxHeight: 720 },
  { id: '480p', label: '480p SD (1.5 Mbps)', maxBitrate: 1_500_000, maxHeight: 480 },
  { id: '360p', label: '360p Data Saver (800 kbps)', maxBitrate: 800_000, maxHeight: 360 },
];

export function VideoPlayer({ userId, item, initialStartSeconds = 0, defaultQuality = 'direct', onClose }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);

  const [mediaSource, setMediaSource] = useState<MediaSourceInfo | null>(null);
  const [playSessionId, setPlaySessionId] = useState<string>('');
  const [audioStreams, setAudioStreams] = useState<MediaStream[]>([]);
  const [subtitleStreams, setSubtitleStreams] = useState<MediaStream[]>([]);

  const [quality, setQuality] = useState<string>(defaultQuality);
  const [audioIndex, setAudioIndex] = useState<number | undefined>(undefined);
  const [subIndex, setSubIndex] = useState<number>(-1);
  const [speed, setSpeed] = useState<number>(1);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(initialStartSeconds);
  const [duration, setDuration] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showCast, setShowCast] = useState(false);
  const [remoteSessions, setRemoteSessions] = useState<SessionInfo[]>([]);
  const [castStatus, setCastStatus] = useState<string | null>(null);
  const pendingSeekRef = useRef<number>(initialStartSeconds);

  // Fetch PlaybackInfo from Jellyfin backend
  useEffect(() => {
    let alive = true;
    setBuffering(true);
    setError(null);

    api.getPlaybackInfo(userId, item.Id)
      .then((info) => {
        if (!alive) return;
        const src = info.MediaSources?.[0];
        if (!src) {
          setError('No playable media source found for this title.');
          setBuffering(false);
          return;
        }
        setMediaSource(src);
        setPlaySessionId(info.PlaySessionId);
        const streams = src.MediaStreams ?? [];
        const auds = streams.filter((s) => s.Type === 'Audio');
        const subs = streams.filter((s) => s.Type === 'Subtitle');
        setAudioStreams(auds);
        setSubtitleStreams(subs);
        const defAud = auds.find((a) => a.IsDefault) ?? auds[0];
        if (defAud) setAudioIndex(defAud.Index);
        if (src.RunTimeTicks) setDuration(src.RunTimeTicks / 10_000_000);
        api.reportPlaying(item.Id, src.Id, info.PlaySessionId, secondsToTicks(initialStartSeconds)).catch(() => {});
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Unable to start playback.');
        setBuffering(false);
      });

    return () => {
      alive = false;
    };
  }, [userId, item.Id, initialStartSeconds]);

  // Attach Direct Play or HLS Transcode source whenever quality / audio changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !mediaSource || !playSessionId) return;

    setBuffering(true);
    setError(null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const q = QUALITY_OPTIONS.find((opt) => opt.id === quality) ?? QUALITY_OPTIONS[0];
    const defaultAudio = audioStreams.find((a) => a.IsDefault)?.Index ?? audioStreams[0]?.Index;
    const needsAudioTranscode = audioIndex !== undefined && defaultAudio !== undefined && audioIndex !== defaultAudio;
    const useHls = q.id !== 'direct' || needsAudioTranscode || !mediaSource.SupportsDirectPlay;

    const resumeAt = pendingSeekRef.current > 1 ? pendingSeekRef.current : 0;

    const applySeekAndPlay = () => {
      if (resumeAt > 1 && video.duration && resumeAt < video.duration - 2) {
        video.currentTime = resumeAt;
      } else if (resumeAt > 1) {
        video.currentTime = resumeAt;
      }
      pendingSeekRef.current = 0;
      video.playbackRate = speed;
      video.play().catch(() => {});
    };

    if (!useHls) {
      const container = (mediaSource.Container || 'mp4').split(',')[0];
      video.src = api.directPlayUrl(item.Id, mediaSource.Id, container);
      video.onloadedmetadata = applySeekAndPlay;
    } else {
      const url = api.hlsStreamUrl(item.Id, mediaSource.Id, playSessionId, {
        maxBitrate: q.maxBitrate || undefined,
        maxHeight: q.maxHeight || undefined,
        audioStreamIndex: audioIndex,
      });
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          xhrSetup: (xhr) => {
            xhr.setRequestHeader('Authorization', authHeaderValue(api.getToken()));
          },
        });
        hlsRef.current = hls;
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, applySeekAndPlay);
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            setError(`Streaming error: ${data.details}. Try switching quality to Original (Direct Play).`);
            setBuffering(false);
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
        video.onloadedmetadata = applySeekAndPlay;
      } else {
        setError('HLS playback is not supported in this browser.');
      }
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [mediaSource, playSessionId, item.Id, quality, audioIndex, audioStreams]);

  // Apply subtitle text track selection
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = 'disabled';
    }
    if (subIndex >= 0) {
      const targetPos = subtitleStreams.findIndex((s) => s.Index === subIndex);
      if (targetPos >= 0 && tracks[targetPos]) {
        tracks[targetPos].mode = 'showing';
      }
    }
  }, [subIndex, subtitleStreams, mediaSource]);

  // Periodic watch progress reporting (Continue Watching & Watch History)
  useEffect(() => {
    if (!mediaSource || !playSessionId) return;
    const id = window.setInterval(() => {
      const video = videoRef.current;
      if (!video) return;
      api.reportProgress(item.Id, mediaSource.Id, playSessionId, secondsToTicks(video.currentTime), video.paused).catch(() => {});
    }, 10_000);
    return () => {
      window.clearInterval(id);
    };
  }, [item.Id, mediaSource, playSessionId]);

  const handleClose = () => {
    const video = videoRef.current;
    if (mediaSource && playSessionId && video) {
      api.reportStopped(item.Id, mediaSource.Id, playSessionId, secondsToTicks(video.currentTime)).catch(() => {});
    }
    onClose();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        video.paused ? video.play().catch(() => {}) : video.pause();
      } else if (e.key === 'ArrowRight') {
        video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        video.currentTime = Math.max(0, video.currentTime - 10);
      } else if (e.key === 'm') {
        video.muted = !video.muted;
        setMuted(video.muted);
      } else if (e.key === 'f') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mediaSource, playSessionId]);

  const bumpControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!showSettings && !showCast && videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, 3200);
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    v.paused ? v.play().catch(() => {}) : v.pause();
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + delta));
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    } else {
      el.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    }
  };

  const togglePiP = () => {
    const v = videoRef.current;
    if (!v) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else if ('requestPictureInPicture' in v) {
      v.requestPictureInPicture().catch(() => {});
    }
  };

  const openCastMenu = async () => {
    const next = !showCast;
    setShowCast(next);
    setShowSettings(false);
    setCastStatus(null);
    if (next) {
      try {
        const list = await api.getSessions();
        setRemoteSessions(list.filter((s) => s.SupportsRemoteControl));
      } catch {
        setRemoteSessions([]);
      }
    }
  };

  const castToSession = async (session: SessionInfo) => {
    try {
      await api.sendRemotePlay(session.Id, item.Id);
      setCastStatus(`Sent to ${session.DeviceName || session.Client}`);
    } catch {
      setCastStatus('Failed to send playback command.');
    }
  };

  const switchQuality = (nextQ: string) => {
    if (videoRef.current) pendingSeekRef.current = videoRef.current.currentTime;
    setQuality(nextQ);
  };

  const switchAudio = (nextAud: number) => {
    if (videoRef.current) pendingSeekRef.current = videoRef.current.currentTime;
    setAudioIndex(nextAud);
  };

  const changeSpeed = (s: number) => {
    setSpeed(s);
    if (videoRef.current) videoRef.current.playbackRate = s;
  };

  return (
    <div
      ref={containerRef}
      className="ff-player-root"
      onMouseMove={bumpControls}
      onClick={() => {
        setShowSettings(false);
        setShowCast(false);
        bumpControls();
      }}
    >
      <video
        ref={videoRef}
        className="ff-player-video"
        crossOrigin="anonymous"
        playsInline
        onClick={(e) => {
          e.stopPropagation();
          togglePlay();
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          setControlsVisible(true);
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
        onDurationChange={(e) => {
          const d = (e.target as HTMLVideoElement).duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
      >
        {mediaSource
          ? subtitleStreams.map((sub) => (
              <track
                key={sub.Index}
                kind="subtitles"
                label={sub.DisplayTitle || sub.Title || sub.Language || `Track ${sub.Index}`}
                srcLang={sub.Language || 'en'}
                src={api.subtitleVttUrl(item.Id, mediaSource.Id, sub.Index)}
              />
            ))
          : null}
      </video>

      {/* Top Overlay */}
      <div
        className={`ff-player-top ${controlsVisible ? '' : 'ff-player-hidden'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button type="button" className="ff-icon-btn" onClick={handleClose} aria-label="Exit Player">
            <ArrowLeft size={20} />
          </button>
          <div>
            <div style={{ fontFamily: 'var(--ff-font-display)', fontWeight: 700, fontSize: '1.1rem' }}>
              {item.Name}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ff-text-secondary)' }}>
              {item.SeriesName ? `${item.SeriesName} · S${item.ParentIndexNumber ?? 1}E${item.IndexNumber ?? 1}` : 'FREEFLIX Cinema Player'}
              {' · '}
              {QUALITY_OPTIONS.find((q) => q.id === quality)?.label}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`ff-icon-btn ${showCast ? 'is-active' : ''}`} onClick={openCastMenu} title="Cast / Remote Devices" aria-label="Cast to device">
            <Cast size={18} />
          </button>
          <button
            type="button"
            className={`ff-icon-btn ${showSettings ? 'is-active' : ''}`}
            onClick={() => {
              setShowSettings(!showSettings);
              setShowCast(false);
            }}
            title="Quality, Audio & Subtitles"
            aria-label="Playback settings"
          >
            <Settings size={18} />
          </button>
        </div>
      </div>

      {buffering && !error ? (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div className="ff-splash-bar" />
        </div>
      ) : null}

      {error ? (
        <div className="ff-player-popover" style={{ left: '50%', right: 'auto', bottom: '50%', transform: 'translate(-50%, 50%)', width: 'min(420px, 90vw)' }}>
          <div className="ff-alert ff-alert-error" style={{ marginBottom: 0 }}>{error}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="ff-btn ff-btn-glass ff-btn-sm" onClick={() => switchQuality('direct')}>Use Direct Play</button>
            <button type="button" className="ff-btn ff-btn-primary ff-btn-sm" onClick={handleClose}>Close</button>
          </div>
        </div>
      ) : null}

      {/* Settings Popover */}
      {showSettings ? (
        <div className="ff-player-popover" onClick={(e) => e.stopPropagation()}>
          <div>
            <label htmlFor="ff-quality-select">Video Quality</label>
            <select id="ff-quality-select" className="ff-select" style={{ width: '100%' }} value={quality} onChange={(e) => switchQuality(e.target.value)}>
              {QUALITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ff-audio-select">Audio Track</label>
            <select
              id="ff-audio-select"
              className="ff-select"
              style={{ width: '100%' }}
              value={audioIndex ?? ''}
              onChange={(e) => switchAudio(Number(e.target.value))}
              disabled={audioStreams.length === 0}
            >
              {audioStreams.length === 0 ? <option value="">Default Audio</option> : null}
              {audioStreams.map((a) => (
                <option key={a.Index} value={a.Index}>
                  {a.DisplayTitle || a.Title || a.Language || `Audio ${a.Index}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ff-sub-select">Subtitles</label>
            <select
              id="ff-sub-select"
              className="ff-select"
              style={{ width: '100%' }}
              value={subIndex}
              onChange={(e) => setSubIndex(Number(e.target.value))}
            >
              <option value={-1}>Off</option>
              {subtitleStreams.map((s) => (
                <option key={s.Index} value={s.Index}>
                  {s.DisplayTitle || s.Title || s.Language || `Subtitle ${s.Index}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ff-speed-select">Playback Speed</label>
            <select id="ff-speed-select" className="ff-select" style={{ width: '100%' }} value={speed} onChange={(e) => changeSpeed(Number(e.target.value))}>
              {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                <option key={sp} value={sp}>{sp === 1 ? 'Normal (1×)' : `${sp}×`}</option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {/* Cast / Remote Devices Popover */}
      {showCast ? (
        <div className="ff-player-popover" onClick={(e) => e.stopPropagation()}>
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Cast & Remote Playback</div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ff-text-secondary)', lineHeight: 1.45 }}>
            Compatible Chromecast, DLNA, and connected Freeflix/Jellyfin client sessions appear below.
          </p>
          {castStatus ? <div className="ff-alert ff-alert-ok" style={{ marginBottom: 0 }}>{castStatus}</div> : null}
          {remoteSessions.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--ff-text-muted)' }}>No remote devices currently connected.</div>
          ) : (
            remoteSessions.map((s) => (
              <button key={s.Id} type="button" className="ff-btn ff-btn-glass ff-btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => castToSession(s)}>
                <span>{s.DeviceName || s.Client}</span>
                <span style={{ color: 'var(--ff-text-muted)' }}>{s.UserName}</span>
              </button>
            ))
          )}
        </div>
      ) : null}

      {/* Bottom Controls */}
      <div
        className={`ff-player-bottom ${controlsVisible ? '' : 'ff-player-hidden'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="range"
          className="ff-player-seek"
          min={0}
          max={duration || 100}
          step={0.1}
          value={Math.min(currentTime, duration || 100)}
          onChange={(e) => {
            const next = Number(e.target.value);
            if (videoRef.current) videoRef.current.currentTime = next;
            setCurrentTime(next);
          }}
          aria-label="Seek position"
        />

        <div className="ff-player-controls">
          <div className="ff-player-group">
            <button type="button" className="ff-icon-btn" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <Pause size={18} /> : <Play size={18} fill="#fff" />}
            </button>
            <button type="button" className="ff-icon-btn" onClick={() => seekBy(-10)} aria-label="Back 10 seconds">
              <RotateCcw size={17} />
            </button>
            <button type="button" className="ff-icon-btn" onClick={() => seekBy(10)} aria-label="Forward 10 seconds">
              <RotateCw size={17} />
            </button>
            <button
              type="button"
              className="ff-icon-btn"
              onClick={() => {
                if (!videoRef.current) return;
                videoRef.current.muted = !muted;
                setMuted(!muted);
              }}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                setMuted(v === 0);
                if (videoRef.current) {
                  videoRef.current.volume = v;
                  videoRef.current.muted = v === 0;
                }
              }}
              style={{ width: 84, accentColor: 'var(--ff-accent)' }}
              aria-label="Volume"
            />
            <span style={{ fontSize: '0.84rem', color: '#e4e4e7', marginLeft: 4 }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="ff-player-group">
            {subtitleStreams.length > 0 ? (
              <button
                type="button"
                className={`ff-icon-btn ${subIndex >= 0 ? 'is-active' : ''}`}
                onClick={() => setSubIndex(subIndex >= 0 ? -1 : subtitleStreams[0].Index)}
                title="Toggle Subtitles"
                aria-label="Toggle Subtitles"
              >
                <Subtitles size={18} />
              </button>
            ) : null}
            <button type="button" className="ff-icon-btn" onClick={togglePiP} title="Picture in Picture" aria-label="Picture in Picture">
              <PictureInPicture2 size={17} />
            </button>
            <button type="button" className="ff-icon-btn" onClick={toggleFullscreen} title="Fullscreen" aria-label="Fullscreen">
              {isFullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
