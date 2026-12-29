import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { AiLanguage, PortalRole } from '../../types/campus';

interface GeminiLiveVoiceProps {
  activeRole: PortalRole;
  collegeLabel: string;
  defaultMode?: VoiceModeId;
  compact?: boolean;
}

export type VoiceModeId =
  | 'tutor'
  | 'english'
  | 'viva'
  | 'interview'
  | 'leadership'
  | 'announcement'
  | 'receptionist'
  | 'support';

const VOICE_MODES: { id: VoiceModeId; label: string; desc: string }[] = [
  { id: 'tutor', label: 'AI Voice Tutor', desc: 'Interactive concept explanations' },
  { id: 'english', label: 'Spoken English Coach', desc: 'Gentle grammar & fluency practice' },
  { id: 'viva', label: 'Viva Preparation', desc: 'Oral exam questioning & feedback' },
  { id: 'interview', label: 'Mock Interview', desc: 'HR & technical campus placement prep' },
  { id: 'leadership', label: 'Executive Voice Query', desc: 'Principal / Faculty briefings' },
  { id: 'announcement', label: 'Notice Dictation', desc: 'Draft polished announcements aloud' },
  { id: 'receptionist', label: 'Public Receptionist', desc: 'Admissions & campus visitor desk' },
  { id: 'support', label: 'Campus Support Guide', desc: 'Library, hostel, transport & parent help' },
];

function floatToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return samples;
}

export function GeminiLiveVoice({
  activeRole,
  collegeLabel,
  defaultMode = 'tutor',
  compact = false,
}: GeminiLiveVoiceProps) {
  const [mode, setMode] = useState<VoiceModeId>(defaultMode);
  const [lang, setLang] = useState<AiLanguage>('en');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [muted, setMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const [transcript, setTranscript] = useState<
    { id: number; who: 'you' | 'ai'; text: string }[]
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopPlayback = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  };

  const cleanupSession = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    stopPlayback();
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    levelRef.current = 0;
  };

  useEffect(() => {
    return () => cleanupSession();
  }, []);

  // Live waveform visualizer
  const startWaveform = () => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bars = 36;
      const gap = w / bars;
      const amp = Math.max(0.08, Math.min(1, levelRef.current * 4));
      const now = Date.now() / 160;
      for (let i = 0; i < bars; i++) {
        const wave = Math.abs(Math.sin(now + i * 0.45));
        const barH = Math.max(4, wave * amp * (h - 8));
        ctx.fillStyle = i % 2 === 0 ? '#A855F7' : '#38BDF8';
        ctx.fillRect(i * gap + 2, (h - barH) / 2, Math.max(3, gap - 4), barH);
      }
      levelRef.current *= 0.92;
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
  };

  const playChunk = (base64Audio: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    const float32 = base64Pcm16ToFloat32(base64Audio);
    const buffer = outCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);
    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);
    const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
    levelRef.current = Math.max(levelRef.current, 0.55);
  };

  const handleStart = async () => {
    if (!consent) {
      setErrorMsg('Please confirm microphone consent before starting a live voice session.');
      return;
    }
    setErrorMsg('');
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        mode,
        lang,
        role: activeRole,
        college: collegeLabel,
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live?${qs.toString()}`);
      wsRef.current = ws;

      const inCtx = new AudioContext({ sampleRate: 16000 });
      const outCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inCtx;
      outputCtxRef.current = outCtx;
      nextStartTimeRef.current = outCtx.currentTime;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            ready?: boolean;
            audio?: string;
            interrupted?: boolean;
            inputTranscript?: string;
            outputTranscript?: string;
            error?: string;
          };
          if (msg.error) {
            setErrorMsg(msg.error);
            setStatus('error');
            cleanupSession();
            return;
          }
          if (msg.ready) {
            setStatus('live');
          }
          if (msg.audio) {
            playChunk(msg.audio);
          }
          if (msg.interrupted) {
            stopPlayback();
          }
          if (msg.inputTranscript) {
            setTranscript((prev) => [
              ...prev.slice(-24),
              { id: Date.now() + Math.random(), who: 'you', text: msg.inputTranscript! },
            ]);
          }
          if (msg.outputTranscript) {
            setTranscript((prev) => [
              ...prev.slice(-24),
              { id: Date.now() + Math.random(), who: 'ai', text: msg.outputTranscript! },
            ]);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setErrorMsg('Unable to connect to the Gemini Live voice bridge. Use text fallback below.');
        setStatus('error');
        cleanupSession();
      };

      ws.onclose = () => {
        setStatus((s) => (s === 'error' ? 'error' : 'idle'));
      };

      const source = inCtx.createMediaStreamSource(stream);
      const processor = inCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      source.connect(processor);
      processor.connect(inCtx.destination);

      processor.onaudioprocess = (e) => {
        if (mutedRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        const data = e.inputBuffer.getChannelData(0);
        let rms = 0;
        for (let i = 0; i < data.length; i += 4) rms += data[i] * data[i];
        levelRef.current = Math.max(levelRef.current, Math.sqrt(rms / (data.length / 4)));
        const base64 = floatToPcm16Base64(data);
        wsRef.current.send(JSON.stringify({ audio: base64 }));
      };

      startWaveform();
    } catch (err) {
      cleanupSession();
      setStatus('error');
      setErrorMsg(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow mic access in your browser or use the text fallback below.'
          : err instanceof Error
            ? err.message
            : 'Failed to start microphone capture.'
      );
    }
  };

  const handleStop = () => {
    cleanupSession();
    setStatus('idle');
  };

  const handleSendFallbackText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = fallbackText.trim();
    if (!text) return;
    setTranscript((prev) => [...prev.slice(-24), { id: Date.now(), who: 'you', text }]);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ text }));
    } else {
      setErrorMsg('Voice session is offline — start a Live session or use the Gemini Chatbot tab for text Q&A.');
    }
    setFallbackText('');
  };

  return (
    <div className="campus-card-glow space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-card)] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Radio className="h-4 w-4" /> Gemini Live Voice Studio
          </div>
          <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
            Real-Time Voice Assistant ({collegeLabel})
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Powered by <code>gemini-4-live</code> (16 kHz PCM in / 24 kHz PCM out) · No audio recordings are stored by default.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Zero Recording Storage
        </span>
      </div>

      {/* Mode & Language Controls */}
      <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        <div className={compact ? '' : 'sm:col-span-2'}>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
            Voice Persona Mode
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as VoiceModeId)}
            disabled={status === 'live'}
            className="campus-input w-full px-3 py-2 text-xs"
          >
            {VOICE_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.desc}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
            Spoken Language
          </label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as AiLanguage)}
            disabled={status === 'live'}
            className="campus-input w-full px-3 py-2 text-xs"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
      </div>

      {/* Consent Gate */}
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3 text-xs text-[var(--text-secondary)]">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 accent-[#7C3AED]"
        />
        <span>
          I consent to streaming live microphone audio solely for this real-time session. Audio is not recorded or saved after the call ends.
        </span>
      </label>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Waveform + Controls */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-[#080D1C] p-5">
        <canvas ref={canvasRef} width={520} height={64} className="h-16 w-full max-w-lg rounded-lg" />
        <div className="text-xs font-semibold text-slate-300">
          {status === 'live'
            ? muted
              ? 'Live — Microphone muted'
              : 'Live — Listening & speaking in real time'
            : status === 'connecting'
              ? 'Connecting to Gemini Live...'
              : 'Ready to start voice session'}
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          {status !== 'live' && status !== 'connecting' ? (
            <button
              onClick={() => void handleStart()}
              className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
            >
              <Mic className="h-4 w-4" /> Start Live Voice
            </button>
          ) : (
            <>
              <button
                onClick={() => setMuted((m) => !m)}
                className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                {muted ? <MicOff className="h-4 w-4 text-amber-400" /> : <Mic className="h-4 w-4 text-emerald-400" />}
                {muted ? 'Unmute' : 'Mute'}
              </button>
              <button
                onClick={stopPlayback}
                className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Volume2 className="h-4 w-4 text-sky-400" /> Interrupt AI
              </button>
              <button
                onClick={handleStop}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
              >
                <PhoneOff className="h-4 w-4" /> End Session
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Transcription */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-[var(--text-primary)]">Live Transcription</div>
        <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3 text-xs">
          {transcript.length === 0 ? (
            <p className="text-[var(--text-muted)]">
              Transcripts from you and Gemini Live will appear here during an active session.
            </p>
          ) : (
            transcript.map((t) => (
              <div key={t.id} className={t.who === 'you' ? 'text-sky-300' : 'text-purple-200'}>
                <strong className="uppercase">{t.who === 'you' ? 'You' : 'Gemini'}:</strong> {t.text}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Text Fallback Input */}
      <form onSubmit={handleSendFallbackText} className="flex gap-2">
        <input
          value={fallbackText}
          onChange={(e) => setFallbackText(e.target.value)}
          placeholder="Accessibility / text fallback input (sends into active session)..."
          className="campus-input flex-1 px-3.5 py-2 text-xs"
        />
        <button type="submit" className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold">
          <Send className="h-3.5 w-3.5" /> Send
        </button>
      </form>
    </div>
  );
}
