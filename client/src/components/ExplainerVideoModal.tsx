import { useState, useEffect, useRef, useCallback } from "react";
import { X, Play, Volume2, VolumeX, Shield, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "hero-dapp-intro-completed";
const VIDEO_URL = "/hero-explainer-edited.mp4";
const POSTER_URL = "/hero-soldier.webp"; // retarget: hero-explainer-poster.webp absent from client/public (404)
const HERO_LOGO_URL = "/hero-soldier.webp";
// If the media never reaches "playing" within this window after a tap, surface the fallback UI.
const PLAY_WATCHDOG_MS = 12000;
const MAX_AUTO_RETRIES = 1;

type Step = "video" | "disclaimer";

export default function ExplainerVideoModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<Step>("video");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [showPlayButton, setShowPlayButton] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  // Video src is NOT set until user clicks play — prevents 11MB download on page load
  const videoRef = useRef<HTMLVideoElement>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRetriesRef = useRef(0);
  const resumeOnReadyRef = useRef(false);
  const wantsPlayRef = useRef(false);

  useEffect(() => {
    const completed = localStorage.getItem(STORAGE_KEY);
    if (!completed) {
      const timer = setTimeout(() => setIsOpen(true), 5000);
      return () => clearTimeout(timer);
    }
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current) {
      clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const markFailed = useCallback(() => {
    clearWatchdog();
    setIsLoading(false);
    setIsPlaying(false);
    setShowPlayButton(false);
    setLoadFailed(true);
  }, [clearWatchdog]);

  const armWatchdog = useCallback(() => {
    clearWatchdog();
    watchdogRef.current = setTimeout(() => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused || video.readyState < 2 || video.currentTime === 0) {
        markFailed();
      }
    }, PLAY_WATCHDOG_MS);
  }, [clearWatchdog, markFailed]);

  // Start playback synchronously inside the user gesture where possible (iOS/WKWebView),
  // always muted first so autoplay policies allow it; the sound toggle is available after.
  const startPlayback = useCallback(
    (video: HTMLVideoElement) => {
      video.muted = true;
      video.defaultMuted = true;
      setIsMuted(true);
      setIsLoading(true);
      setLoadFailed(false);
      armWatchdog();
      const p = video.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          // "playing" event finalizes UI state
        }).catch((err: unknown) => {
          const name = (err as { name?: string } | undefined)?.name;
          // AbortError happens when a new load interrupts play(); resume once media is ready.
          if (name === "AbortError") {
            resumeOnReadyRef.current = true;
            return;
          }
          if (video.error) {
            markFailed();
            return;
          }
          // Autoplay/gesture rejection: keep the play button so the user can tap again.
          clearWatchdog();
          setIsLoading(false);
          setShowPlayButton(true);
        });
      }
    },
    [armWatchdog, clearWatchdog, markFailed]
  );

  const handlePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    wantsPlayRef.current = true;
    if (!video.getAttribute("src")) {
      // Set src directly on the element so play() runs in the same gesture tick.
      video.setAttribute("src", VIDEO_URL);
      
    }
    startPlayback(video);
  }, [startPlayback]);

  const handleRetry = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    autoRetriesRef.current = 0;
    setLoadFailed(false);
    setIsLoading(true);
    wantsPlayRef.current = true;
    // Cache-busting query forces a fresh request instead of a cached error response.
    const retrySrc = VIDEO_URL + "?retry=" + Date.now();
    video.setAttribute("src", retrySrc);
    
    video.load();
    startPlayback(video);
  }, [startPlayback]);

  const handleVideoError = useCallback(() => {
    const video = videoRef.current;
    if (!video || !wantsPlayRef.current) return;
    // One automatic self-heal attempt (transient network / edge error), then show fallback.
    if (autoRetriesRef.current < MAX_AUTO_RETRIES) {
      autoRetriesRef.current += 1;
      const retrySrc = VIDEO_URL + "?retry=" + Date.now();
      setTimeout(() => {
        const v = videoRef.current;
        if (!v) return;
        
        v.setAttribute("src", retrySrc);
        v.load();
        startPlayback(v);
      }, 800);
      return;
    }
    markFailed();
  }, [markFailed, startPlayback]);

  const handleCanPlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (resumeOnReadyRef.current && wantsPlayRef.current && video.paused && !video.error) {
      resumeOnReadyRef.current = false;
      video.play().catch(() => {});
    }
  }, []);

  const handlePlaying = useCallback(() => {
    clearWatchdog();
    setIsLoading(false);
    setLoadFailed(false);
    setIsPlaying(true);
    setShowPlayButton(false);
  }, [clearWatchdog]);

  useEffect(() => () => clearWatchdog(), [clearWatchdog]);

  const handleToggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  }, []);

  const handleSkipVideo = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    clearWatchdog();
    setStep("disclaimer");
  }, [clearWatchdog]);

  const handleContinue = useCallback(() => {
    clearWatchdog();
    setStep("disclaimer");
  }, [clearWatchdog]);

  const handleAcceptDisclaimer = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, "true");
    setIsOpen(false);
  }, []);

  const handleClose = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, "true");
    setIsOpen(false);
  }, []);

  const handleVideoEnded = useCallback(() => {
    setStep("disclaimer");
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/85 backdrop-blur-sm" />
      {/* Content */}
      <div className="relative z-10 flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-2xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: "90vh" }}>

          {step === "video" && (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/50 shrink-0">
                <div className="flex items-center gap-2">
                  <img src={HERO_LOGO_URL} alt="HERO" className="w-7 h-7 rounded-full object-cover border border-[var(--gold)]" />
                  <div>
                    <h3 className="font-bold text-sm text-foreground">Welcome to HERO Dapp</h3>
                    <p className="text-xs text-muted-foreground">Quick overview of the ecosystem</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={handleContinue} className="text-xs h-7 border-[var(--gold)] text-[var(--gold-type)] hover:bg-[var(--lift)]">
                    Continue →
                  </Button>
                  <button onClick={handleClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" aria-label="Close">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Video Player — video src only set after user clicks play */}
              <div className="aspect-video bg-black relative">
                <video
                  ref={videoRef}
                  className="w-full h-full object-contain"
                  muted
                  playsInline
                  {...({ "webkit-playsinline": "true" } as Record<string, string>)}
                  preload="none"
                  poster={POSTER_URL}
                  controls={loadFailed}
                  onEnded={handleVideoEnded}
                  onPlaying={handlePlaying}
                  onError={handleVideoError}
                  onCanPlay={handleCanPlay}
                  onPlay={() => { setIsPlaying(true); }}
                  onPause={() => setIsPlaying(false)}
                >
                </video>

                {/* Play overlay — shown until playback actually starts */}
                {showPlayButton && !loadFailed && (
                  <div
                    className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black/40"
                    onClick={handlePlay}
                  >
                    <div className="w-16 h-16 rounded-full bg-[var(--gold)] flex items-center justify-center shadow-lg hover:bg-[var(--gold-hi)] transition-colors">
                      {isLoading ? (
                        <div className="h-7 w-7 animate-spin rounded-full border-2 border-black border-t-transparent" aria-label="Loading video" />
                      ) : (
                        <Play className="w-7 h-7 text-black ml-1" />
                      )}
                    </div>
                  </div>
                )}

                {/* Fallback — shown when the video cannot be loaded, never a silent stall */}
                {loadFailed && (
                  <div
                    role="alert"
                    data-testid="intro-video-fallback"
                    className="absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-2 bg-black/75 p-4 text-center"
                    style={{ bottom: "3rem" }}
                  >
                    <p className="text-sm font-semibold text-white">The intro video couldn't load.</p>
                    <p className="text-xs text-white/70">
                      Your network or a security check may be blocking the video file. You can retry, open the video directly, or continue.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button size="sm" onClick={handleRetry} className="bg-[var(--gold)] hover:bg-[var(--gold-hi)] text-black text-xs h-8">
                        Retry
                      </Button>
                      <a
                        href={VIDEO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-md border border-[var(--gold)] px-3 h-8 text-xs text-[var(--gold-type)] hover:bg-[var(--lift)]"
                      >
                        Open video directly
                      </a>
                      <Button size="sm" variant="ghost" onClick={handleSkipVideo} className="text-xs h-8 text-white/80">
                        Continue
                      </Button>
                    </div>
                  </div>
                )}

                {/* Mute toggle (bottom-right) */}
                {isPlaying && !loadFailed && (
                  <button
                    onClick={handleToggleMute}
                    className="absolute bottom-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
                    aria-label={isMuted ? "Unmute" : "Mute"}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2.5 border-t border-border bg-card/50 flex items-center justify-between shrink-0">
                <p className="text-xs text-muted-foreground">
                  Join:{" "}
                  <a href="https://t.me/VetsInCrypto/1" target="_blank" rel="noopener noreferrer" className="text-[var(--gold-type)] hover:underline">
                    t.me/VetsInCrypto
                  </a>
                </p>
                <Button size="sm" variant="ghost" onClick={handleSkipVideo} className="text-muted-foreground hover:text-foreground text-xs h-7">
                  Skip Video →
                </Button>
              </div>
            </>
          )}

          {step === "disclaimer" && (
            <>
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-card/50 shrink-0">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[var(--gold-type)]" />
                  <div>
                    <h3 className="font-bold text-sm text-foreground">Beta Disclaimer</h3>
                    <p className="text-xs text-muted-foreground">Please read before proceeding</p>
                  </div>
                </div>
                <button onClick={handleClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto space-y-4 flex-1">
                <div className="flex items-start gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-amber-400 font-semibold text-sm">Important Notice</h4>
                    <p className="text-muted-foreground text-sm mt-1">
                      This application is currently in <strong className="text-foreground">BETA</strong> and is provided as-is for testing and educational purposes.
                    </p>
                  </div>
                </div>
                <div className="space-y-2.5 text-sm text-muted-foreground">
                  <p><strong className="text-foreground">No Financial Advice:</strong> Nothing on this platform constitutes financial, investment, or trading advice. Always do your own research (DYOR).</p>
                  <p><strong className="text-foreground">Risk Acknowledgment:</strong> Cryptocurrency and DeFi involve significant risk, including the potential loss of all invested capital.</p>
                  <p><strong className="text-foreground">Beta Software:</strong> This dApp is under active development. Features may change, break, or be removed without notice.</p>
                  <p><strong className="text-foreground">No Warranties:</strong> The HERO ecosystem, VIC Foundation, and all associated parties provide no warranties of any kind.</p>
                  <p><strong className="text-foreground">Regulatory Compliance:</strong> Users are responsible for ensuring compliance with all applicable laws in their jurisdiction.</p>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-border bg-card/50 flex items-center justify-between shrink-0">
                <p className="text-xs text-muted-foreground hidden sm:block">
                  By clicking "I Understand & Accept", you agree to the above terms.
                </p>
                <Button size="sm" onClick={handleAcceptDisclaimer} className="bg-[var(--gold)] hover:bg-[var(--gold-hi)] text-black whitespace-nowrap w-full sm:w-auto">
                  I Understand & Accept
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
