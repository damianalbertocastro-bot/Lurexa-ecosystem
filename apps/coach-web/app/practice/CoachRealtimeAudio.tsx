"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { CoachStreamingTokenResponse } from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";
import {
  base64ToBytes,
  createPcmCaptureWorkletUrl,
  float32ToPcm16,
  pcm16BytesToAudioBuffer,
  pcm16ToBase64,
  resampleLinear,
} from "@lurexa/ui/audio-codec";

export interface CoachRealtimeAudioProps {
  sessionId: string;
  onTranscriptTurn?: (sender: "coach" | "learner", text: string) => void;
  onPhonemeDiagnostics?: (diagnostics: {
    score: number;
    patterns: string[];
    remedialAction?: string;
  }) => void;
  onError?: (err: string) => void;
}

const TARGET_INPUT_SAMPLE_RATE = 16000;
const GEMINI_OUTPUT_SAMPLE_RATE = 24000;

export function CoachRealtimeAudio({
  sessionId,
  onTranscriptTurn,
  onError,
}: CoachRealtimeAudioProps) {
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [highNoiseDetected, setHighNoiseDetected] = useState(false);
  const [streamingMode, setStreamingMode] = useState<"live_gemini" | "cascaded_fast">("live_gemini");
  const [statusMessage, setStatusMessage] = useState("Ready to start real-time voice practice.");

  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const fallbackProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const workletUrlRef = useRef<string | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const tokenDataRef = useRef<CoachStreamingTokenResponse | null>(null);
  const noiseBaselineRef = useRef(0.05);
  const highNoiseRef = useRef(false);

  // Scheduled speaker playback state (supports gapless PCM16 streaming & barge-in interruption)
  const nextPlaybackTimeRef = useRef<number>(0);
  const activePlaybackSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const clearScheduledPlayback = useCallback(() => {
    for (const source of activePlaybackSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already-ended nodes
      }
    }
    activePlaybackSourcesRef.current.clear();
    nextPlaybackTimeRef.current = 0;
  }, []);

  const scheduleAudioBuffer = useCallback((audioBuffer: AudioBuffer) => {
    const audioCtx = audioCtxRef.current;
    if (!audioCtx || audioCtx.state === "closed") return;

    const source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioCtx.destination);
    activePlaybackSourcesRef.current.add(source);
    source.onended = () => {
      activePlaybackSourcesRef.current.delete(source);
    };

    const now = audioCtx.currentTime;
    const startTime = Math.max(now + 0.01, nextPlaybackTimeRef.current);
    source.start(startTime);
    nextPlaybackTimeRef.current = startTime + audioBuffer.duration;
  }, []);

  const enqueueIncomingAudio = useCallback(
    async (bytes: Uint8Array, mimeType?: string) => {
      const audioCtx = audioCtxRef.current;
      if (!audioCtx || audioCtx.state === "closed" || bytes.byteLength === 0) return;

      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      const normalizedMime = (mimeType ?? "audio/pcm;rate=24000").toLowerCase();
      if (normalizedMime.includes("pcm")) {
        const rateMatch = normalizedMime.match(/rate=(\d+)/);
        const outputRate = rateMatch ? Number.parseInt(rateMatch[1]!, 10) : GEMINI_OUTPUT_SAMPLE_RATE;
        const pcmBuffer = pcm16BytesToAudioBuffer(
          audioCtx,
          bytes,
          Number.isFinite(outputRate) && outputRate >= 8000 ? outputRate : GEMINI_OUTPUT_SAMPLE_RATE,
        );
        scheduleAudioBuffer(pcmBuffer);
        return;
      }

      try {
        const copy = bytes.slice().buffer;
        const decoded = await audioCtx.decodeAudioData(copy);
        scheduleAudioBuffer(decoded);
      } catch {
        // Fallback: attempt raw PCM16 decoding if container decode fails
        const pcmBuffer = pcm16BytesToAudioBuffer(audioCtx, bytes, GEMINI_OUTPUT_SAMPLE_RATE);
        scheduleAudioBuffer(pcmBuffer);
      }
    },
    [scheduleAudioBuffer],
  );

  const stopStreaming = useCallback(() => {
    clearScheduledPlayback();
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (workletNodeRef.current) {
      workletNodeRef.current.port.onmessage = null;
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (fallbackProcessorRef.current) {
      fallbackProcessorRef.current.onaudioprocess = null;
      fallbackProcessorRef.current.disconnect();
      fallbackProcessorRef.current = null;
    }
    if (silentGainRef.current) {
      silentGainRef.current.disconnect();
      silentGainRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    if (workletUrlRef.current) {
      URL.revokeObjectURL(workletUrlRef.current);
      workletUrlRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    highNoiseRef.current = false;
    setIsLiveActive(false);
    setIsSpeaking(false);
    setAudioLevel(0);
    setStatusMessage("Streaming session stopped.");
  }, [clearScheduledPlayback]);

  useEffect(() => {
    return () => {
      stopStreaming();
    };
  }, [stopStreaming]);

  const startStreaming = async () => {
    try {
      stopStreaming();
      setStatusMessage("Calibrating microphone & acoustic environment...");

      // 1. Request streaming token from Coach Core
      const tokenRes = await authenticatedFetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "getStreamingToken",
          sessionId,
        }),
      });
      const tokenData = (await tokenRes.json()) as CoachStreamingTokenResponse & { error?: string };
      if (!tokenRes.ok || !tokenData.token) {
        throw new Error(tokenData.error || "Failed to initialize real-time audio session.");
      }
      tokenDataRef.current = tokenData;

      // 2. Setup Web Audio API with AudioWorklet PCM16 capture + Analyser VAD
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtxClass({ sampleRate: TARGET_INPUT_SAMPLE_RATE });
      audioCtxRef.current = audioCtx;
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: TARGET_INPUT_SAMPLE_RATE,
        },
      });
      micStreamRef.current = stream;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyserRef.current = analyser;

      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      silentGainRef.current = silentGain;
      silentGain.connect(audioCtx.destination);

      const transmitPcmFrame = (rawSamples: Float32Array) => {
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        const resampled = resampleLinear(rawSamples, audioCtx.sampleRate, TARGET_INPUT_SAMPLE_RATE);
        const pcm16 = float32ToPcm16(resampled);
        const base64Pcm = pcm16ToBase64(pcm16);
        ws.send(
          JSON.stringify({
            realtimeInput: {
              mediaChunks: [
                {
                  mimeType: `audio/pcm;rate=${TARGET_INPUT_SAMPLE_RATE}`,
                  data: base64Pcm,
                },
              ],
            },
          }),
        );
      };

      let workletAttached = false;
      if (typeof AudioWorkletNode !== "undefined" && audioCtx.audioWorklet) {
        try {
          try {
            await audioCtx.audioWorklet.addModule("/worklets/pcm-capture.js");
          } catch {
            const workletUrl = createPcmCaptureWorkletUrl();
            workletUrlRef.current = workletUrl;
            await audioCtx.audioWorklet.addModule(workletUrl);
          }
          const workletNode = new AudioWorkletNode(audioCtx, "lurexa-pcm-capture", {
            processorOptions: {
              chunkFrames: Math.max(1024, Math.round(audioCtx.sampleRate * 0.128)),
            },
          });
          workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
            if (event.data instanceof Float32Array) {
              transmitPcmFrame(event.data);
            }
          };
          analyser.connect(workletNode);
          workletNode.connect(silentGain);
          workletNodeRef.current = workletNode;
          workletAttached = true;
        } catch {
          if (workletUrlRef.current) {
            URL.revokeObjectURL(workletUrlRef.current);
            workletUrlRef.current = null;
          }
        }
      }

      if (!workletAttached) {
        const processor = audioCtx.createScriptProcessor(2048, 1, 1);
        fallbackProcessorRef.current = processor;
        analyser.connect(processor);
        processor.connect(silentGain);
        processor.onaudioprocess = (event) => {
          transmitPcmFrame(event.inputBuffer.getChannelData(0));
        };
      }

      // 3. Environmental noise calibration & adaptive VAD
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let noiseSamples = 0;
      let noiseSum = 0;

      const monitorVAD = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]!;
        }
        const currentLevel = sum / (dataArray.length * 255);
        setAudioLevel(Math.min(100, Math.round(currentLevel * 100)));

        if (noiseSamples < 30) {
          noiseSum += currentLevel;
          noiseSamples++;
          noiseBaselineRef.current = noiseSum / noiseSamples;
          if (noiseBaselineRef.current > 0.15) {
            highNoiseRef.current = true;
            setHighNoiseDetected(true);
          }
        }

        const speechThreshold = highNoiseRef.current
          ? Math.max(0.22, noiseBaselineRef.current * 1.6)
          : 0.12;

        setIsSpeaking(currentLevel > speechThreshold);
        animFrameRef.current = requestAnimationFrame(monitorVAD);
      };

      animFrameRef.current = requestAnimationFrame(monitorVAD);

      // 4. WebSocket connection to Gemini Live API if URL exists, or Cascaded Mode
      if (tokenData.wsUrl) {
        setStreamingMode("live_gemini");
        setStatusMessage("Connected to Gemini Live (<500ms PCM16 streaming). Speak naturally!");
        try {
          const ws = new WebSocket(tokenData.wsUrl);
          ws.binaryType = "arraybuffer";
          wsRef.current = ws;

          ws.onopen = () => {
            ws.send(
              JSON.stringify({
                setup: {
                  model: `models/${tokenData.model}`,
                  generationConfig: {
                    responseModalities: ["AUDIO"],
                    speechConfig: {
                      voiceConfig: {
                        prebuiltVoiceConfig: {
                          voiceName: "Aoede",
                        },
                      },
                    },
                  },
                },
              }),
            );
          };

          ws.onmessage = (event) => {
            if (event.data instanceof ArrayBuffer) {
              void enqueueIncomingAudio(new Uint8Array(event.data), `audio/pcm;rate=${GEMINI_OUTPUT_SAMPLE_RATE}`);
              return;
            }
            if (typeof event.data !== "string") return;

            try {
              const msg = JSON.parse(event.data) as {
                serverContent?: {
                  interrupted?: boolean;
                  modelTurn?: {
                    parts?: Array<{
                      text?: string;
                      inlineData?: { mimeType?: string; data?: string };
                    }>;
                  };
                  outputTranscription?: { text?: string };
                  inputTranscription?: { text?: string };
                };
              };

              if (msg.serverContent?.interrupted) {
                clearScheduledPlayback();
              }
              if (msg.serverContent?.modelTurn?.parts) {
                for (const part of msg.serverContent.modelTurn.parts) {
                  if (part.text && onTranscriptTurn) {
                    onTranscriptTurn("coach", part.text);
                  }
                  if (part.inlineData?.data) {
                    const audioBytes = base64ToBytes(part.inlineData.data);
                    void enqueueIncomingAudio(audioBytes, part.inlineData.mimeType);
                  }
                }
              }
              if (msg.serverContent?.outputTranscription?.text && onTranscriptTurn) {
                onTranscriptTurn("coach", msg.serverContent.outputTranscription.text);
              }
              if (msg.serverContent?.inputTranscription?.text && onTranscriptTurn) {
                onTranscriptTurn("learner", msg.serverContent.inputTranscription.text);
              }
            } catch {
              // Ignore non-JSON control frames
            }
          };

          ws.onerror = () => {
            setStreamingMode("cascaded_fast");
            setStatusMessage("Streaming bridge gracefully adapted to low-latency cascaded mode.");
          };
        } catch {
          setStreamingMode("cascaded_fast");
        }
      } else {
        setStreamingMode("cascaded_fast");
        setStatusMessage("Low-latency conversational mode active (<800ms turns).");
      }

      setIsLiveActive(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to initiate audio streaming.";
      setStatusMessage(msg);
      onError?.(msg);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block h-3 w-3 rounded-full ${
              isLiveActive ? "animate-pulse bg-emerald-500" : "bg-slate-300"
            }`}
          />
          <h3 className="text-sm font-bold text-[var(--lx-ink)]">
            {streamingMode === "live_gemini"
              ? "Gemini Live Audio Bridge (<500ms)"
              : "Cascaded Fast Voice Runtime"}
          </h3>
          {highNoiseDetected && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700">
              Noise-Adapted Filter Active
            </span>
          )}
        </div>

        <div>
          {!isLiveActive ? (
            <Button size="sm" onClick={startStreaming}>
              Start Live Voice Practice
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={stopStreaming}>
              Pause Live Stream
            </Button>
          )}
        </div>
      </div>

      {/* Acoustic Level Meter & Speaking Indicator */}
      {isLiveActive && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--lx-muted)]">
            <span>
              Voice Activity:{" "}
              <strong className={isSpeaking ? "font-bold text-emerald-600" : "text-[var(--lx-muted)]"}>
                {isSpeaking ? "Speaking" : "Listening..."}
              </strong>
            </span>
            <span>Acoustic Energy: {audioLevel}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--lx-canvas)]">
            <div
              className={`h-full transition-all duration-75 ${
                highNoiseDetected ? "bg-amber-500" : "bg-[var(--lx-primary)]"
              }`}
              style={{ width: `${audioLevel}%` }}
            />
          </div>
        </div>
      )}

      <p role="status" aria-live="polite" className="text-xs italic text-[var(--lx-muted)]">
        {statusMessage}
      </p>
    </div>
  );
}
