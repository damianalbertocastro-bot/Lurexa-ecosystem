"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  createPcmCaptureWorkletUrl,
  float32ToPcm16,
  pcm16ToBase64,
  resampleLinear,
} from "./audio-codec";

export interface UseRealtimeAudioStreamOptions {
  sampleRate?: number;
  vadThreshold?: number; // RMS threshold (0.01 to 0.1)
  silenceDurationMs?: number; // silence to trigger turn complete
  onPcmChunk?: (pcmBase64: string, rms: number) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
}

export interface UseRealtimeAudioStreamReturn {
  isStreaming: boolean;
  isSpeaking: boolean;
  volume: number; // 0 to 1
  frequencies: Uint8Array | null;
  error: string | null;
  startStream: () => Promise<void>;
  stopStream: () => void;
}

export function useRealtimeAudioStream({
  sampleRate = 16000,
  vadThreshold = 0.02,
  silenceDurationMs = 700,
  onPcmChunk,
  onSpeechStart,
  onSpeechEnd,
}: UseRealtimeAudioStreamOptions = {}): UseRealtimeAudioStreamReturn {
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [frequencies, setFrequencies] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const workletUrlRef = useRef<string | null>(null);
  const speakingRef = useRef<boolean>(false);
  const lastSpeechTimeRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  const stopStream = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (workletNodeRef.current) {
      workletNodeRef.current.port.onmessage = null;
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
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
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsStreaming(false);
    setIsSpeaking(false);
    speakingRef.current = false;
    setVolume(0);
  }, []);

  const startStream = useCallback(async () => {
    stopStream();
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioCtx({ sampleRate });
      audioContextRef.current = audioContext;

      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      source.connect(analyser);

      // Zero-gain sink keeps graph active without routing mic audio back to speakers
      const silentGain = audioContext.createGain();
      silentGain.gain.value = 0;
      silentGainRef.current = silentGain;
      silentGain.connect(audioContext.destination);

      const handleFloatFrame = (rawFrame: Float32Array) => {
        const resampled = resampleLinear(rawFrame, audioContext.sampleRate, sampleRate);
        let sumSquares = 0;
        for (let i = 0; i < resampled.length; i++) {
          const sample = resampled[i]!;
          sumSquares += sample * sample;
        }
        const rms = Math.sqrt(sumSquares / Math.max(1, resampled.length));
        setVolume(Math.min(1, rms * 5));

        const now = Date.now();
        if (rms > vadThreshold) {
          lastSpeechTimeRef.current = now;
          if (!speakingRef.current) {
            speakingRef.current = true;
            setIsSpeaking(true);
            onSpeechStart?.();
          }
        } else if (speakingRef.current && now - lastSpeechTimeRef.current > silenceDurationMs) {
          speakingRef.current = false;
          setIsSpeaking(false);
          onSpeechEnd?.();
        }

        if (onPcmChunk) {
          const pcm16 = float32ToPcm16(resampled);
          onPcmChunk(pcm16ToBase64(pcm16), rms);
        }
      };

      let workletAttached = false;
      if (typeof AudioWorkletNode !== "undefined" && audioContext.audioWorklet) {
        try {
          try {
            await audioContext.audioWorklet.addModule("/worklets/pcm-capture.js");
          } catch {
            const workletUrl = createPcmCaptureWorkletUrl();
            workletUrlRef.current = workletUrl;
            await audioContext.audioWorklet.addModule(workletUrl);
          }
          const workletNode = new AudioWorkletNode(audioContext, "lurexa-pcm-capture", {
            processorOptions: {
              chunkFrames: Math.max(1024, Math.round(audioContext.sampleRate * 0.128)),
            },
          });
          workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
            if (event.data instanceof Float32Array) {
              handleFloatFrame(event.data);
            }
          };
          analyser.connect(workletNode);
          workletNode.connect(silentGain);
          workletNodeRef.current = workletNode;
          workletAttached = true;
        } catch {
          // Gracefully fall back to ScriptProcessorNode below
          if (workletUrlRef.current) {
            URL.revokeObjectURL(workletUrlRef.current);
            workletUrlRef.current = null;
          }
        }
      }

      if (!workletAttached) {
        const processor = audioContext.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;
        analyser.connect(processor);
        processor.connect(silentGain);
        processor.onaudioprocess = (event) => {
          handleFloatFrame(event.inputBuffer.getChannelData(0));
        };
      }

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const updateMetrics = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(freqData);
        setFrequencies(new Uint8Array(freqData));
        animFrameRef.current = requestAnimationFrame(updateMetrics);
      };
      animFrameRef.current = requestAnimationFrame(updateMetrics);

      setIsStreaming(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to initialize realtime audio.";
      setError(msg);
    }
  }, [sampleRate, vadThreshold, silenceDurationMs, onPcmChunk, onSpeechStart, onSpeechEnd, stopStream]);

  useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  return {
    isStreaming,
    isSpeaking,
    volume,
    frequencies,
    error,
    startStream,
    stopStream,
  };
}
