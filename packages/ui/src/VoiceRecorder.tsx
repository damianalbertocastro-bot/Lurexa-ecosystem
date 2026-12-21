"use client";

import React, { useState, useRef, useEffect } from "react";
import { useLocale } from "@lurexa/i18n";
import { Button } from "./button";
import { AudioWaveform } from "./AudioWaveform";
import { useSoundEffects } from "./useSoundEffects";
import { selectSupportedAudioRecordingMimeType } from "./audio-codec";

export interface VoiceRecorderProps {
  promptText?: string;
  targetPhoneme?: string;
  onRecordingComplete?: (audioBlob: Blob, durationMs: number) => void;
  onError?: (message: string) => void;
  className?: string;
}

export function VoiceRecorder({
  promptText,
  targetPhoneme,
  onRecordingComplete,
  onError,
  className = "",
}: VoiceRecorderProps) {
  const { locale } = useLocale();
  const isEs = locale === "es";
  const isFr = locale === "fr";

  const copy = isEs
    ? {
        targetTitle: "Objetivo de pronunciación",
        listenAria: "Escuchar pronunciación modelo",
        listenTitle: "Escuchar modelo nativo",
        focusLabel: "Enfoque:",
        recordingLabel: "Grabando",
        readyLabel: "Muestra de voz lista",
        playback: "Reproducir",
        idleHint: "Pulsa Grabar para practicar esta frase en voz alta",
        stopRecording: "Detener grabación",
        recordAgain: "Grabar de nuevo",
        recordVoice: "Grabar tu voz",
        tryAgain: "Intentar micrófono de nuevo",
        unsupported:
          "Este navegador no admite grabación de audio. Prueba con Chrome, Edge o Safari actualizado y verifica los permisos del micrófono.",
        denied:
          "Permiso de micrófono denegado. Habilita el micrófono en la configuración del navegador para este sitio e inténtalo de nuevo.",
        notFound:
          "No se detectó ningún micrófono conectado. Conecta o selecciona un micrófono e inténtalo de nuevo.",
        emptyCapture:
          "No se capturó audio válido. Verifica que tu micrófono no esté silenciado e inténtalo de nuevo.",
      }
    : isFr
      ? {
          targetTitle: "Cible de prononciation",
          listenAria: "Écouter la prononciation modèle",
          listenTitle: "Écouter le modèle natif",
          focusLabel: "Objectif :",
          recordingLabel: "Enregistrement",
          readyLabel: "Échantillon vocal prêt",
          playback: "Écouter",
          idleHint: "Appuyez sur Enregistrer pour pratiquer cette phrase à voix haute",
          stopRecording: "Arrêter l'enregistrement",
          recordAgain: "Réenregistrer",
          recordVoice: "Enregistrer votre voix",
          tryAgain: "Réessayer le microphone",
          unsupported:
            "L'enregistrement audio n'est pas pris en charge par ce navigateur. Utilisez un navigateur récent et vérifiez les autorisations du microphone.",
          denied:
            "L'accès au microphone a été refusé. Autorisez le microphone dans les paramètres de votre navigateur pour ce site, puis réessayez.",
          notFound:
            "Aucun microphone n'a été détecté sur cet appareil. Branchez ou sélectionnez un microphone et réessayez.",
          emptyCapture:
            "Aucun son n'a été capturé. Vérifiez que votre microphone n'est pas coupé puis réessayez.",
        }
      : {
          targetTitle: "Pronunciation Target",
          listenAria: "Listen to model pronunciation",
          listenTitle: "Listen to native model",
          focusLabel: "Focus:",
          recordingLabel: "Recording",
          readyLabel: "Spoken sample ready",
          playback: "Playback",
          idleHint: "Press Record to practice speaking this target phrase",
          stopRecording: "Stop Recording",
          recordAgain: "Record Again",
          recordVoice: "Record Your Voice",
          tryAgain: "Try microphone again",
          unsupported:
            "Audio recording is unavailable in this browser. Open Lurexa in a supported browser and enable microphone permissions.",
          denied:
            "Microphone access was denied. Enable microphone permission in your browser settings for this site and try again.",
          notFound:
            "No microphone was detected on this device. Connect or select a microphone and try again.",
          emptyCapture:
            "No audio was captured. Check that your microphone is not muted and try again.",
        };

  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const { playClick, playSuccess } = useSoundEffects();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setMicError(null);

    if (
      typeof navigator === "undefined"
      || !navigator.mediaDevices?.getUserMedia
      || typeof MediaRecorder === "undefined"
    ) {
      setIsRecording(false);
      setMicError(copy.unsupported);
      onError?.(copy.unsupported);
      return;
    }

    try {
      playClick();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = selectSupportedAudioRecordingMimeType();
      const mediaRecorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const resolvedMime =
          mediaRecorder.mimeType ||
          audioChunksRef.current[0]?.type ||
          preferredMime ||
          "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: resolvedMime });
        const recordedDuration = Math.max(0, Date.now() - startTimeRef.current);
        if (audioBlob.size === 0) {
          setMicError(copy.emptyCapture);
          onError?.(copy.emptyCapture);
          return;
        }
        setAudioUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return URL.createObjectURL(audioBlob);
        });
        if (onRecordingComplete) {
          onRecordingComplete(audioBlob, recordedDuration);
        }
        playSuccess();
      };

      mediaRecorder.start(100);
      setIsRecording(true);
      startTimeRef.current = Date.now();
      setDuration(0);

      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 200);
    } catch (err) {
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const errName = err instanceof DOMException ? err.name : "";
      const friendlyMessage =
        errName === "NotFoundError" || errName === "DevicesNotFoundError"
          ? copy.notFound
          : errName === "NotAllowedError" || errName === "PermissionDeniedError" || errName === "SecurityError"
            ? copy.denied
            : copy.unsupported;
      setMicError(friendlyMessage);
      onError?.(friendlyMessage);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const playRecordedAudio = () => {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.play().catch((e) => console.warn("Audio play error", e));
  };

  const speakNativeModel = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !promptText) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(promptText);
    utterance.lang = "en-US";
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className={`rounded-3xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-[var(--lx-card-shadow)] ${className}`}
    >
      {promptText && (
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--lx-border)] pb-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[var(--lx-muted)]">
              {copy.targetTitle}
            </p>
            <p className="text-base font-black text-[var(--lx-ink)]">{promptText}</p>
          </div>
          <button
            type="button"
            onClick={speakNativeModel}
            aria-label={copy.listenAria}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 transition hover:bg-indigo-500/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 dark:text-indigo-400"
            title={copy.listenTitle}
          >
            <span aria-hidden="true">🔊</span>
          </button>
        </div>
      )}

      {targetPhoneme && (
        <div className="mb-3 inline-flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-1 text-xs font-extrabold text-[var(--lx-warning-text,#b45309)]">
          <span>🎯 {copy.focusLabel} <code className="font-mono text-xs">{targetPhoneme}</code></span>
        </div>
      )}

      {micError && (
        <div
          role="alert"
          className="my-3 flex flex-col gap-2 rounded-2xl border border-[var(--lx-destructive)]/30 bg-[var(--lx-destructive-surface)] p-3.5 text-xs text-[var(--lx-ink)] sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="font-semibold leading-5 text-[var(--lx-destructive-text)]">{micError}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void startRecording()}
            className="min-h-11 shrink-0 rounded-xl px-3 font-bold sm:min-h-9"
          >
            {copy.tryAgain}
          </Button>
        </div>
      )}

      <div className="my-3 flex min-h-[56px] items-center justify-center rounded-2xl bg-[var(--lx-canvas)] p-3">
        {isRecording ? (
          <div className="flex w-full flex-col items-center gap-2">
            <AudioWaveform active={true} variant="recording" barCount={18} />
            <span className="text-xs font-black text-[var(--lx-destructive-text)] animate-pulse">
              ● {copy.recordingLabel} ({duration}s)
            </span>
          </div>
        ) : audioUrl ? (
          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--lx-success-text)]">
              <span>✓ {copy.readyLabel}</span>
            </div>
            <button
              type="button"
              onClick={playRecordedAudio}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--lx-primary)] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 sm:min-h-9 sm:py-1.5"
            >
              <span aria-hidden="true">▶</span>
              <span>{copy.playback}</span>
            </button>
          </div>
        ) : (
          <p className="text-xs font-medium text-[var(--lx-muted)]">
            {copy.idleHint}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
        {isRecording ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={stopRecording}
            className="min-h-11 w-full sm:w-auto sm:min-h-9 rounded-xl font-bold active:scale-95 transition shadow-md shadow-rose-500/20 ring-2 ring-rose-500/30"
          >
            ⏹ {copy.stopRecording}
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void startRecording()}
            className="min-h-11 w-full sm:w-auto sm:min-h-9 rounded-xl font-bold shadow-md shadow-indigo-500/20 transition hover:shadow-lg active:scale-95"
          >
            🎙️ {audioUrl ? copy.recordAgain : copy.recordVoice}
          </Button>
        )}
      </div>
    </div>
  );
}
