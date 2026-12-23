"use client";

import React, { useState } from "react";
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Clock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  StickyNote,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Subject } from "@/lib/api";
import { formatClock, formatHumanDuration } from "@/lib/format";
import { SubjectNotepad } from "@/components/SubjectNotepad";

interface TimerPanelProps {
  activeSubject: Subject | null;
  nextSubject: Subject | null;
  liveElapsedSeconds: number;
  liveRemainingSeconds: number;
  actionLoading: boolean;
  onStart: () => void;
  onPause: () => void;
  onComplete: () => void;
  onReset: () => void;
  onSaveNotes: (id: string, notes: string) => Promise<void>;
}

export function TimerPanel({
  activeSubject,
  nextSubject,
  liveElapsedSeconds,
  liveRemainingSeconds,
  actionLoading,
  onStart,
  onPause,
  onComplete,
  onReset,
  onSaveNotes,
}: TimerPanelProps) {
  const [showNotepad, setShowNotepad] = useState(true);

  if (!activeSubject) {
    return (
      <div className="rounded-3xl border border-slate-800/80 bg-slate-900/60 p-8 lg:p-10 flex flex-col items-center justify-center text-center min-h-[460px] shadow-2xl shadow-black/30">
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-5">
          <Clock className="w-8 h-8 text-indigo-400" />
        </div>
        <h2 className="text-2xl font-semibold text-white mb-2">
          Seu ciclo ainda está vazio
        </h2>
        <p className="text-slate-400 max-w-md text-sm leading-relaxed">
          Adicione suas matérias ao lado com o tempo dedicado a cada uma. O
          relógio controlará sua sessão atual, salvará onde você parou e
          enviará cada matéria concluída para o final da fila automaticamente.
        </p>
      </div>
    );
  }

  const totalSeconds = Math.max(1, activeSubject.durationMinutes * 60);
  const progressRatio = Math.min(
    1,
    Math.max(0, liveElapsedSeconds / totalSeconds)
  );
  const progressPercent = Math.round(progressRatio * 100);

  // SVG Ring dimensions
  const size = 280;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const isPausedMidway = !activeSubject.isRunning && liveElapsedSeconds > 0;
  const hasNotes = Boolean(activeSubject.notes?.trim());

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-900/75 p-6 sm:p-8 lg:p-10 shadow-2xl shadow-black/40 flex flex-col justify-between">
      {/* Subtle ambient glow using the active subject's color */}
      <div
        className="pointer-events-none absolute -top-28 -left-28 h-72 w-72 rounded-full opacity-20 blur-3xl transition-colors duration-700"
        style={{ backgroundColor: activeSubject.color }}
      />

      {/* Top Status & Current Subject Header */}
      <div className="relative z-10 flex flex-col items-center text-center">
        {activeSubject.isRunning ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-1 text-xs font-medium text-emerald-300 mb-4">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            ESTUDANDO AGORA
          </span>
        ) : isPausedMidway ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 border border-amber-500/30 px-3.5 py-1 text-xs font-medium text-amber-300 mb-4">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            PAUSADO · PRONTO PARA CONTINUAR DE ONDE PAROU
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-3.5 py-1 text-xs font-medium text-indigo-300 mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            VEZ ATUAL NO CICLO
          </span>
        )}

        <div className="flex items-center gap-2.5 mb-1">
          <span
            className="h-3.5 w-3.5 rounded-full shrink-0 shadow-sm"
            style={{ backgroundColor: activeSubject.color }}
          />
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {activeSubject.name}
          </h2>
        </div>

        <p className="text-sm text-slate-400">
          Meta da rodada:{" "}
          <span className="text-slate-200 font-medium">
            {activeSubject.durationMinutes} min
          </span>
          {activeSubject.completedCycles > 0 && (
            <span className="ml-2 text-slate-500">
              • {activeSubject.completedCycles}{" "}
              {activeSubject.completedCycles === 1
                ? "ciclo concluído"
                : "ciclos concluídos"}
            </span>
          )}
        </p>
      </div>

      {/* Circular Countdown Clock */}
      <div className="relative z-10 my-7 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          <svg
            width={size}
            height={size}
            className="-rotate-90 transform drop-shadow-lg"
          >
            {/* Track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="rgba(148, 163, 184, 0.12)"
              strokeWidth={strokeWidth}
            />
            {/* Active Progress */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke={activeSubject.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300 ease-out"
            />
          </svg>

          {/* Center Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="text-xs uppercase tracking-widest text-slate-400 mb-1">
              Tempo Restante
            </span>
            <div className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-white tabular-nums">
              {formatClock(liveRemainingSeconds)}
            </div>
            <div className="mt-2.5 text-xs text-slate-400">
              Estudado:{" "}
              <span className="text-slate-200 font-medium">
                {formatHumanDuration(liveElapsedSeconds)}
              </span>{" "}
              <span className="text-slate-500">({progressPercent}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & Active Subject Notepad */}
      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {activeSubject.isRunning ? (
            <button
              type="button"
              onClick={onPause}
              disabled={actionLoading}
              className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-semibold px-7 py-3.5 text-base shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              <Pause className="w-5 h-5 fill-current" />
              Pausar e Salvar Posição
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              disabled={actionLoading}
              className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-indigo-500 hover:bg-indigo-400 active:scale-[0.99] text-white font-semibold px-7 py-3.5 text-base shadow-lg shadow-indigo-500/25 transition cursor-pointer disabled:opacity-50"
            >
              <Play className="w-5 h-5 fill-current" />
              {isPausedMidway ? "Continuar de Onde Parei" : "Iniciar Estudo"}
            </button>
          )}

          <button
            type="button"
            onClick={onComplete}
            disabled={actionLoading}
            title="Concluir esta matéria agora e enviá-la para o final do ciclo"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-800/80 hover:bg-slate-800 hover:border-slate-600 text-slate-200 font-medium px-5 py-3.5 text-sm transition cursor-pointer disabled:opacity-50"
          >
            <SkipForward className="w-4 h-4 text-emerald-400" />
            Concluir e Enviar p/ Fim
          </button>

          {liveElapsedSeconds > 0 && (
            <button
              type="button"
              onClick={onReset}
              disabled={actionLoading}
              title="Reiniciar o tempo apenas desta rodada atual"
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 px-4 py-3.5 text-sm transition cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              Reiniciar Rodada
            </button>
          )}
        </div>

        {/* Active Subject Notepad Section */}
        <div className="pt-3 border-t border-slate-800/80 space-y-3">
          <button
            type="button"
            onClick={() => setShowNotepad((prev) => !prev)}
            className="w-full flex items-center justify-between rounded-xl bg-slate-950/50 hover:bg-slate-950/80 border border-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <StickyNote
                className="w-3.5 h-3.5"
                style={{ color: activeSubject.color }}
              />
              <span>Anotações de {activeSubject.name}</span>
              {hasNotes && (
                <span className="rounded-full bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 text-[10px] text-indigo-300">
                  Com anotações
                </span>
              )}
            </span>
            {showNotepad ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showNotepad && (
            <SubjectNotepad
              subjectId={activeSubject._id}
              subjectName={activeSubject.name}
              subjectColor={activeSubject.color}
              notes={activeSubject.notes || ""}
              onSaveNotes={onSaveNotes}
            />
          )}
        </div>

        {/* Next in cycle preview bar */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs sm:text-sm text-slate-400">
          {nextSubject ? (
            <div className="flex items-center gap-2 truncate">
              <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Próxima da fila:</span>
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: nextSubject.color }}
              />
              <span className="font-medium text-slate-200 truncate">
                {nextSubject.name}
              </span>
              <span className="text-slate-500">
                ({nextSubject.durationMinutes} min)
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-slate-600" />
              <span>
                Única matéria no ciclo (ao concluir, iniciará nova rodada)
              </span>
            </div>
          )}

          <span className="text-xs text-slate-500 hidden sm:inline">
            Ao zerar, vai p/ o fim da fila
          </span>
        </div>
      </div>
    </div>
  );
}
