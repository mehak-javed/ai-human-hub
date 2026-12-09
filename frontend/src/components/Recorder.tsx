"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";

import { buttonClass, primaryClass } from "@/components/story-ui";
import { ApiError } from "@/lib/api";

type Phase = "idle" | "recording" | "paused" | "recorded" | "sending";

type Props = {
  /** The longest recording allowed, in seconds. */
  maxSeconds: number;
  /** Uploads the recording; throws ApiError if the server refuses it. */
  send: (token: string, audio: Blob) => Promise<void>;
  title?: string;
  hint?: string;
  /** Smaller, for answering one question. */
  compact?: boolean;
};

// Opus in WebM (Chrome, Firefox, Edge) or AAC in MP4 (Safari, iPhone).
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
// Shorter clips are mostly silence, and speech-to-text then guesses badly.
const MIN_SECONDS = 3;
// Plenty for speech, and keeps a 10-minute recording around 2.5 MB.
const AUDIO_BITS_PER_SECOND = 32_000;

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function stopRecorder(recorder: MediaRecorder | null) {
  // stop() throws if the recorder has already stopped.
  if (recorder && recorder.state !== "inactive") {
    recorder.stop();
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.body && typeof error.body === "object") {
    const body = error.body as { detail?: string; audio?: string[] };
    if (body.detail) return body.detail;
    if (body.audio) return body.audio.join(" ");
  }
  if (error instanceof ApiError && error.status === 429) {
    return "You've sent a lot of recordings. Please wait a while and try again.";
  }
  return "Something went wrong on our side. Please try again in a moment.";
}

export function Recorder({
  maxSeconds,
  send: upload,
  title = "Tell us about your idea",
  hint = "Press the button and describe your idea, the way you'd explain it to a friend.",
  compact = false,
}: Props) {
  const { getToken } = useAuth();
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Count recording time while recording (not while paused).
  useEffect(() => {
    if (phase !== "recording") {
      return;
    }
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Stop automatically at the time limit.
  useEffect(() => {
    if (phase === "recording" && seconds >= maxSeconds) {
      stopRecorder(recorderRef.current);
    }
  }, [phase, seconds, maxSeconds]);

  // Release the microphone and the audio preview when leaving the page.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    return () => {
      if (audio) URL.revokeObjectURL(audio.url);
    };
  }, [audio]);

  async function start() {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
      setError("Your browser can't record audio. Please try the latest Chrome, Edge, Firefox or Safari.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setError(
        name === "NotFoundError"
          ? "We couldn't find a microphone. Please plug one in, or use a phone or laptop with a built-in microphone."
          : "Your browser blocked the microphone. Click the lock icon next to the web address, set Microphone to " +
              "Allow, then press the button again.",
      );
      return;
    }

    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, {
      mimeType,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
    });
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      chunksRef.current = [];
      setAudio({ blob, url: URL.createObjectURL(blob) });
      setPhase("recorded");
    };

    streamRef.current = stream;
    recorderRef.current = recorder;
    setSeconds(0);
    recorder.start(1000);
    setPhase("recording");
  }

  function pause() {
    recorderRef.current?.pause();
    setPhase("paused");
  }

  function resume() {
    recorderRef.current?.resume();
    setPhase("recording");
  }

  function stop() {
    stopRecorder(recorderRef.current);
  }

  function discard() {
    setAudio(null);
    setSeconds(0);
    setError(null);
    setPhase("idle");
  }

  async function send() {
    if (!audio) return;
    setPhase("sending");
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError("Your session has expired. Please sign in again.");
        setPhase("recorded");
        return;
      }
      await upload(token, audio.blob);
      // The recording has done its job: drop it from the browser too.
      discard();
    } catch (err: unknown) {
      setError(errorMessage(err));
      setPhase("recorded");
    }
  }

  const percent = Math.min(100, Math.round((seconds / maxSeconds) * 100));
  const live = phase === "recording";
  // The big round button: start when idle, stop while recording or paused.
  const showMain = phase === "idle" || phase === "recording" || phase === "paused";
  const mainLabel = phase === "idle" ? "Start recording" : "Stop recording";

  return (
    <section className={`card flex flex-col items-center gap-5 text-center ${compact ? "p-5" : "p-8"}`}>
      <div className="flex flex-col gap-1">
        <h2 className={`${compact ? "text-lg" : "text-2xl"} font-bold tracking-tight`}>{title}</h2>
        <p role="status" className="text-ink-2">
          {phase === "idle" && hint}
          {phase === "recording" && "Listening… speak naturally. You can pause at any time."}
          {phase === "paused" && "Paused. Carry on when you're ready."}
          {phase === "recorded" && "Listen back, then send it, or record again."}
          {phase === "sending" && "Turning your recording into text…"}
        </p>
      </div>

      {showMain && (
        <div className="relative flex items-center justify-center">
          {/* A soft pulse while we're listening */}
          {live && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-brand opacity-30" />}
          <button
            type="button"
            onClick={() => (phase === "idle" ? start() : stop())}
            aria-label={mainLabel}
            className={`relative flex items-center justify-center rounded-full text-white shadow-xl transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${
              compact ? "h-20 w-20" : "h-28 w-28"
            } ${phase === "idle" ? "bg-gradient-to-br from-[#e8611f] to-[#8e1208]" : "bg-[#17120f]"}`}
          >
            {phase === "idle" ? (
              <svg viewBox="0 0 24 24" aria-hidden className={compact ? "h-8 w-8" : "h-11 w-11"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm7 9a7 7 0 0 1-14 0m7 7v3" />
              </svg>
            ) : (
              <span aria-hidden className={`rounded-md bg-white ${compact ? "h-6 w-6" : "h-8 w-8"}`} />
            )}
          </button>
        </div>
      )}

      {/* Time used, as a big figure and a thin bar */}
      {phase !== "idle" && (
        <div className="flex w-full max-w-xs flex-col gap-2">
          <p className="figure text-4xl" aria-label="Recording time">
            {formatTime(seconds)}
            <span className="text-ink-3"> / {formatTime(maxSeconds)}</span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}
      {phase === "idle" && <p className="text-sm text-ink-3">Up to {formatTime(maxSeconds)} at a time</p>}

      {audio && phase !== "sending" && (
        <audio controls src={audio.url} className="w-full max-w-md">
          Your browser can&apos;t play the recording.
        </audio>
      )}

      <div className="flex flex-wrap justify-center gap-2">
        {phase === "recording" && (
          <button type="button" onClick={pause} className={buttonClass}>
            Pause
          </button>
        )}
        {phase === "paused" && (
          <button type="button" onClick={resume} className={buttonClass}>
            Resume
          </button>
        )}
        {phase === "recorded" && seconds < MIN_SECONDS && (
          <p className="w-full text-sm text-warn">That was very short. Please record a little more, so we hear enough to understand.</p>
        )}
        {(phase === "recorded" || phase === "sending") && (
          <>
            <button type="button" onClick={discard} disabled={phase === "sending"} className={buttonClass}>
              Record again
            </button>
            <button type="button" onClick={send} disabled={phase === "sending" || seconds < MIN_SECONDS} className={primaryClass}>
              {phase === "sending" ? "Sending…" : "Send it to us"}
            </button>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}