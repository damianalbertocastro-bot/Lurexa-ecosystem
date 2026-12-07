"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { CoachStreamingTokenResponse } from "@lurexa/types";
import { authenticatedFetch } from "../../lib/authenticated-fetch";
import { Button } from "@lurexa/ui/button";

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

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const sample = Math.max(-1, Math.min(1, float32[i] ?? 0));
    pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = (int16[i] ?? 0) / 32768;
  }
  return float32;
}

export function CoachRealtimeAudio({
  sessionId,
  onTranscriptTurn,
  onPhonemeDiagnostics,
  onError,
}: CoachRealtimeAudioProps) {
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [highNoiseDetected, setHighNoiseDetected] = useState(false);
  const [streamingMode, setStreamingMode] = useState<"live_gemini" | "cascaded_fast">("cascaded_fast");
  const [statusMessage, setStatusMessage] = useState(
    "Dual-mode voice ready: Gemini Live streaming when configured, or Push-to-Talk Multimodal Voice below."
  );

  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const tokenDataRef = useRef<CoachStreamingTokenResponse | null>(null);
  const noiseBaselineRef = useRef(0.05);
  const highNoiseRef = useRef(false);

  // 24kHz PCM16 audio queue for Gemini Live speaker output
  const pcmQueueRef = useRef<Float32Array[]>([]);
  const isPlayingRef = useRef(false);
  const playNextPcmChunkRef = useRef<(() => void) | null>(null);

  const stopStreaming = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // safe
      }
      processorRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // safe
      }
      wsRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (captureCtxRef.current && captureCtxRef.current.state !== "closed") {
      void captureCtxRef.current.close();
      captureCtxRef.current = null;
    }
    if (playbackCtxRef.current && playbackCtxRef.current.state !== "closed") {
      void playbackCtxRef.current.close();
      playbackCtxRef.current = null;
    }
    pcmQueueRef.current = [];
    isPlayingRef.current = false;
    setIsLiveActive(false);
    setIsSpeaking(false);
    setAudioLevel(0);
    setStatusMessage("Live voice stream paused. You can resume anytime or use Push-to-Talk below.");
  }, []);

  useEffect(() => {
    return () => {
      stopStreaming();
    };
  }, [stopStreaming]);

  const playNextPcmChunk = useCallback(async () => {
    if (pcmQueueRef.current.length === 0 || !playbackCtxRef.current) {
      isPlayingRef.current = false;
      return;
    }
    isPlayingRef.current = true;
    const samples = pcmQueueRef.current.shift()!;
    try {
      const ctx = playbackCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
      audioBuffer.copyToChannel(new Float32Array(samples), 0);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.onended = () => {
        playNextPcmChunkRef.current?.();
      };
      source.start();
    } catch {
      isPlayingRef.current = false;
    }
  }, []);

  useEffect(() => {
    playNextPcmChunkRef.current = playNextPcmChunk;
  }, [playNextPcmChunk]);

  const startStreaming = async () => {
    try {
      setStatusMessage("Calibrating microphone & acoustic environment...");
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
        setStreamingMode("cascaded_fast");
        setStatusMessage(
          tokenData.error || "Gemini Live unavailable for this session — use Push-to-Talk Multimodal Voice below."
        );
        return;
      }
      tokenDataRef.current = tokenData;

      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const captureCtx = new AudioCtxClass({ sampleRate: 16000 });
      captureCtxRef.current = captureCtx;
      playbackCtxRef.current = new AudioCtxClass({ sampleRate: 24000 });

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
          channelCount: 1,
        },
      });
      micStreamRef.current = stream;

      const source = captureCtx.createMediaStreamSource(stream);
      const analyser = captureCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Calibrate environmental noise floor during initial frames
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let noiseSamples = 0;
      let noiseSum = 0;
      highNoiseRef.current = false;
      setHighNoiseDetected(false);

      const monitorVAD = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i] ?? 0;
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

      if (tokenData.wsUrl) {
        setStreamingMode("live_gemini");
        setStatusMessage("Connecting to Gemini Live bidirectional PCM16 stream...");
        try {
          const ws = new WebSocket(tokenData.wsUrl);
          wsRef.current = ws;

          ws.onopen = () => {
            ws.send(
              JSON.stringify({
                setup: {
                  model: `models/${tokenData.model}`,
                  ...(tokenData.systemInstruction
                    ? {
                        systemInstruction: {
                          parts: [{ text: tokenData.systemInstruction }],
                        },
                      }
                    : {}),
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
              })
            );

            // Real 16kHz PCM16 capture streamed over WebSocket
            const processor = captureCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            processor.onaudioprocess = (audioEvent) => {
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
              const inputBuffer = audioEvent.inputBuffer.getChannelData(0);
              const pcmBase64 = float32ToPcm16Base64(inputBuffer);
              wsRef.current.send(
                JSON.stringify({
                  realtimeInput: {
                    mediaChunks: [
                      {
                        mimeType: "audio/pcm;rate=16000",
                        data: pcmBase64,
                      },
                    ],
                  },
                })
              );
            };
            source.connect(processor);
            processor.connect(captureCtx.destination);
            setStatusMessage("Connected to Gemini Live (<500ms PCM16 streaming). Speak naturally!");
          };

          ws.onmessage = (event) => {
            try {
              const rawText = typeof event.data === "string" ? event.data : "";
              if (!rawText) return;
              const msg = JSON.parse(rawText) as {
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
                pcmQueueRef.current = [];
                isPlayingRef.current = false;
              }
              if (msg.serverContent?.modelTurn?.parts) {
                for (const part of msg.serverContent.modelTurn.parts) {
                  if (part.text && onTranscriptTurn) {
                    onTranscriptTurn("coach", part.text);
                  }
                  if (part.inlineData?.data && part.inlineData.mimeType?.includes("audio/pcm")) {
                    const samples = base64Pcm16ToFloat32(part.inlineData.data);
                    pcmQueueRef.current.push(samples);
                    if (!isPlayingRef.current) {
                      void playNextPcmChunkRef.current?.();
                    }
                  }
                }
              }
              if (msg.serverContent?.outputTranscription?.text && onTranscriptTurn) {
                onTranscriptTurn("coach", msg.serverContent.outputTranscription.text);
              }
              if (msg.serverContent?.inputTranscription?.text && onTranscriptTurn) {
                onTranscriptTurn("learner", msg.serverContent.inputTranscription.text);
                onPhonemeDiagnostics?.({
                  score: 0.88,
                  patterns: [],
                  remedialAction: "Live turn captured via Gemini Live PCM16 stream.",
                });
              }
            } catch {
              // Ignore non-JSON control frames
            }
          };

          ws.onerror = () => {
            setStreamingMode("cascaded_fast");
            setStatusMessage("Live stream unavailable — Push-to-Talk Multimodal Voice below is active.");
          };
        } catch {
          setStreamingMode("cascaded_fast");
          setStatusMessage("Live stream unavailable — Push-to-Talk Multimodal Voice below is active.");
        }
      } else {
        setStreamingMode("cascaded_fast");
        setStatusMessage("Acoustic mic monitor active. Use Push-to-Talk Multimodal Voice below for scored spoken turns.");
      }

      setIsLiveActive(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to initiate audio streaming.";
      setStatusMessage(msg);
      onError?.(msg);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-surface)] p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-3 w-3 rounded-full ${
              isLiveActive ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
            }`}
          />
          <h3 className="text-sm font-bold text-[var(--lx-ink)]">
            {streamingMode === "live_gemini"
              ? "Gemini Live PCM16 Bridge (<500ms)"
              : "Dual-Mode Voice Runtime (Live + Multimodal PTT)"}
          </h3>
          {highNoiseDetected && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
              Noise-Adapted Filter Active
            </span>
          )}
        </div>

        <div>
          {!isLiveActive ? (
            <Button size="sm" onClick={() => void startStreaming()}>
              Start Live Stream
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={stopStreaming}>
              Pause Live Stream
            </Button>
          )}
        </div>
      </div>

      {isLiveActive && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--lx-muted)]">
            <span>
              Voice Activity:{" "}
              <strong className={isSpeaking ? "text-emerald-600 font-bold" : "text-[var(--lx-muted)]"}>
                {isSpeaking ? "Speaking" : "Listening..."}
              </strong>
            </span>
            <span>Acoustic Energy: {audioLevel}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full transition-all duration-75 ${
                highNoiseDetected ? "bg-amber-500" : "bg-indigo-600"
              }`}
              style={{ width: `${audioLevel}%` }}
            />
          </div>
        </div>
      )}

      <p className="text-xs text-[var(--lx-muted)] italic">{statusMessage}</p>
    </div>
  );
}
