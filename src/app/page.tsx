"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  GraduationCap,
  Volume2,
  VolumeX,
  Clock,
  Trophy,
  Layers,
  Flame,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { Subject, SubjectsPayload, studyApi } from "@/lib/api";
import {
  formatClock,
  formatHumanDuration,
  formatMinutesLabel,
  playCompletionChime,
} from "@/lib/format";
import { TimerPanel } from "@/components/TimerPanel";
import { SubjectQueue } from "@/components/SubjectQueue";

export default function HomePage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Offset between server clock and local browser clock for drift-free accuracy
  const serverOffsetRef = useRef<number>(0);
  const [nowMs, setNowMs] = useState<number>(0);
  const completingIdRef = useRef<string | null>(null);

  const applyPayload = useCallback((payload: SubjectsPayload) => {
    if (payload.serverTime) {
      const serverTs = new Date(payload.serverTime).getTime();
      if (!Number.isNaN(serverTs)) {
        serverOffsetRef.current = serverTs - Date.now();
      }
    }
    setSubjects(payload.subjects);
    setNowMs(Date.now() + serverOffsetRef.current);
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      setError(null);
      const payload = await studyApi.listSubjects();
      applyPayload(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível conectar ao servidor (verifique se o backend está rodando na porta 3001)."
      );
    } finally {
      setLoading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const activeSubject = subjects[0] ?? null;
  const nextSubject = subjects[1] ?? null;

  // Compute live elapsed & remaining seconds for the active subject
  let liveElapsedSeconds = 0;
  let liveRemainingSeconds = 0;

  if (activeSubject) {
    const totalSeconds = activeSubject.durationMinutes * 60;
    if (activeSubject.isRunning && activeSubject.lastStartedAt && nowMs > 0) {
      const startedMs = new Date(activeSubject.lastStartedAt).getTime();
      const delta = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
      liveElapsedSeconds = Math.min(
        totalSeconds,
        activeSubject.elapsedSeconds + delta
      );
    } else {
      liveElapsedSeconds = Math.min(totalSeconds, activeSubject.elapsedSeconds);
    }
    liveRemainingSeconds = Math.max(0, totalSeconds - liveElapsedSeconds);
  }

  // Tick every 250ms when active subject is running
  useEffect(() => {
    if (!activeSubject?.isRunning) return;

    const interval = setInterval(() => {
      setNowMs(Date.now() + serverOffsetRef.current);
    }, 250);

    return () => clearInterval(interval);
  }, [activeSubject?.isRunning, activeSubject?._id]);

  // Update browser tab title dynamically
  useEffect(() => {
    if (!activeSubject) {
      document.title = "Ciclo de Estudos · Concursos";
      return;
    }

    if (activeSubject.isRunning) {
      document.title = `▶ ${formatClock(liveRemainingSeconds)} · ${activeSubject.name} | Ciclo de Estudos`;
    } else if (liveElapsedSeconds > 0) {
      document.title = `⏸ ${formatClock(liveRemainingSeconds)} · ${activeSubject.name} | Ciclo de Estudos`;
    } else {
      document.title = `${activeSubject.name} (${activeSubject.durationMinutes}m) | Ciclo de Estudos`;
    }
  }, [activeSubject, liveRemainingSeconds, liveElapsedSeconds]);

  // Auto-complete & rotate cycle when running timer reaches 00:00
  useEffect(() => {
    if (!activeSubject || !activeSubject.isRunning || nowMs <= 0) return;
    if (liveRemainingSeconds > 0) return;
    if (completingIdRef.current === activeSubject._id) return;

    completingIdRef.current = activeSubject._id;
    const finishedName = activeSubject.name;
    const finishedMins = activeSubject.durationMinutes;

    (async () => {
      try {
        setActionLoading(true);
        if (soundEnabled) {
          playCompletionChime();
        }
        const payload = await studyApi.completeCurrentSubject(activeSubject._id);
        applyPayload(payload);

        const upcoming = payload.subjects[0];
        setBanner(
          upcoming
            ? `Tempo concluído! "${finishedName}" (${finishedMins} min) foi para o fim do ciclo. Próxima matéria: ${upcoming.name}.`
            : `Tempo concluído! "${finishedName}" completou mais uma rodada do ciclo.`
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao girar ciclo automaticamente."
        );
      } finally {
        setActionLoading(false);
        completingIdRef.current = null;
      }
    })();
  }, [
    activeSubject,
    nowMs,
    liveRemainingSeconds,
    soundEnabled,
    applyPayload,
  ]);

  // Handlers
  async function handleStart() {
    if (!activeSubject) return;
    try {
      setActionLoading(true);
      setError(null);
      setBanner(null);
      const payload = await studyApi.startTimer(activeSubject._id);
      applyPayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao iniciar relógio.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePause() {
    try {
      setActionLoading(true);
      setError(null);
      const payload = await studyApi.pauseTimer();
      applyPayload(payload);
      setBanner(
        activeSubject
          ? `Progresso salvo em "${activeSubject.name}"! Quando voltar, você continuará exatamente de onde parou.`
          : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao pausar relógio.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCompleteManual() {
    if (!activeSubject) return;
    const finishedName = activeSubject.name;
    try {
      setActionLoading(true);
      setError(null);
      if (soundEnabled) {
        playCompletionChime();
      }
      const payload = await studyApi.completeCurrentSubject(activeSubject._id);
      applyPayload(payload);
      const upcoming = payload.subjects[0];
      setBanner(
        upcoming
          ? `"${finishedName}" foi concluída e enviada para o fim do ciclo! Vez atual: ${upcoming.name}.`
          : `"${finishedName}" completou uma rodada no ciclo!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao concluir matéria.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleResetRound() {
    if (!activeSubject) return;
    try {
      setActionLoading(true);
      setError(null);
      const payload = await studyApi.resetCurrentTimer();
      applyPayload(payload);
      setBanner(`Relógio da rodada atual de "${activeSubject.name}" reiniciado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reiniciar rodada.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAddSubject(data: {
    name: string;
    durationMinutes: number;
    color: string;
  }) {
    try {
      setActionLoading(true);
      setError(null);
      const payload = await studyApi.createSubject(data);
      applyPayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar matéria.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSeedExample() {
    const examples = [
      { name: "Português", durationMinutes: 45, color: "#6366f1" },
      { name: "Matemática", durationMinutes: 45, color: "#10b981" },
      { name: "Direito do Trabalho", durationMinutes: 60, color: "#f59e0b" },
      { name: "Direito Administrativo", durationMinutes: 60, color: "#ec4899" },
    ];

    try {
      setActionLoading(true);
      setError(null);
      let latest: SubjectsPayload | null = null;
      for (const item of examples) {
        latest = await studyApi.createSubject(item);
      }
      if (latest) applyPayload(latest);
      setBanner(
        "Ciclo de exemplo criado com Português (45m), Matemática (45m), Direito do Trabalho (60m) e Direito Administrativo (60m)!"
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao carregar matérias de exemplo."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleUpdateSubject(
    id: string,
    data: { name: string; durationMinutes: number; color: string }
  ) {
    try {
      setActionLoading(true);
      setError(null);
      const payload = await studyApi.updateSubject(id, data);
      applyPayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao editar matéria.");
    } finally {
      setActionLoading(false);
    }
  }

  const handleSaveNotes = useCallback(
    async (id: string, notes: string) => {
      const payload = await studyApi.updateSubject(id, { notes });
      applyPayload(payload);
    },
    [applyPayload]
  );

  async function handleDeleteSubject(id: string) {
    try {
      setActionLoading(true);
      setError(null);
      const payload = await studyApi.deleteSubject(id);
      applyPayload(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir matéria.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReorderSubjects(reorderedSubjects: Subject[]) {
    const previousSubjects = subjects;
    const previousTop = previousSubjects[0];
    const newTop = reorderedSubjects[0];

    // If running top item was moved away from 1st place, reflect paused state immediately in optimistic UI
    const optimistic = reorderedSubjects.map((s) => {
      if (
        previousTop &&
        newTop &&
        previousTop._id !== newTop._id &&
        s._id === previousTop._id &&
        s.isRunning
      ) {
        return {
          ...s,
          isRunning: false,
          lastStartedAt: null,
          elapsedSeconds: liveElapsedSeconds,
          effectiveElapsedSeconds: liveElapsedSeconds,
        };
      }
      return s;
    });

    setSubjects(optimistic);

    try {
      setError(null);
      const orderedIds = reorderedSubjects.map((s) => s._id);
      const payload = await studyApi.reorderSubjects(orderedIds);
      applyPayload(payload);
    } catch (err) {
      setSubjects(previousSubjects);
      setError(
        err instanceof Error ? err.message : "Erro ao reordenar matérias."
      );
    }
  }

  // Summary metrics
  const totalCycleMinutes = subjects.reduce(
    (acc, s) => acc + s.durationMinutes,
    0
  );
  const totalCompletedRounds = subjects.reduce(
    (acc, s) => acc + s.completedCycles,
    0
  );
  const totalStudiedAllSubjects = subjects.reduce((acc, s, idx) => {
    if (idx === 0 && s.isRunning) {
      const unsavedLive = Math.max(0, liveElapsedSeconds - s.elapsedSeconds);
      return acc + s.totalStudiedSeconds + unsavedLive;
    }
    return acc + s.totalStudiedSeconds;
  }, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
                Ciclo de Estudos
              </h1>
              <p className="text-xs text-slate-400 hidden sm:block">
                Gestão contínua de disciplinas para concurso público
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
              title="Ativar ou desativar alerta sonoro ao fim do tempo"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span className="hidden sm:inline">Alerta Sonoro</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-slate-500" />
                  <span className="hidden sm:inline">Silencioso</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={fetchSubjects}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 p-2 text-slate-400 hover:text-white transition cursor-pointer"
              title="Sincronizar com o banco de dados"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Notifications & Errors */}
        {error && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs text-rose-300 hover:underline cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {banner && (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{banner}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs text-emerald-300 hover:underline cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {/* Overview Stats Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              Matérias no Ciclo
            </div>
            <div className="text-xl sm:text-2xl font-bold text-white">
              {subjects.length}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              Duração de 1 Ciclo Completo
            </div>
            <div className="text-xl sm:text-2xl font-bold text-white">
              {totalCycleMinutes > 0
                ? formatMinutesLabel(totalCycleMinutes)
                : "0 min"}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Tempo Total Estudado
            </div>
            <div className="text-xl sm:text-2xl font-bold text-white">
              {formatHumanDuration(totalStudiedAllSubjects)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              Blocos Concluídos
            </div>
            <div className="text-xl sm:text-2xl font-bold text-white">
              {totalCompletedRounds}
            </div>
          </div>
        </section>

        {/* Visual Cycle Distribution Bar */}
        {subjects.length > 0 && totalCycleMinutes > 0 && (
          <section className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Distribuição de tempo na fila atual do ciclo</span>
              <span>100% = {formatMinutesLabel(totalCycleMinutes)}</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex gap-0.5">
              {subjects.map((s) => {
                const widthPct = (s.durationMinutes / totalCycleMinutes) * 100;
                return (
                  <div
                    key={s._id}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: s.color,
                    }}
                    title={`${s.name}: ${s.durationMinutes} min (${Math.round(widthPct)}%)`}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Main Two-Column Grid */}
        {loading ? (
          <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-16 text-center text-slate-400">
            Carregando seu ciclo de estudos...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Sticky Timer Column */}
            <div className="lg:col-span-7 lg:sticky lg:top-22">
              <TimerPanel
                activeSubject={activeSubject}
                nextSubject={nextSubject}
                liveElapsedSeconds={liveElapsedSeconds}
                liveRemainingSeconds={liveRemainingSeconds}
                actionLoading={actionLoading}
                onStart={handleStart}
                onPause={handlePause}
                onComplete={handleCompleteManual}
                onReset={handleResetRound}
                onSaveNotes={handleSaveNotes}
              />
            </div>

            {/* Right / Queue & CRUD Column */}
            <div className="lg:col-span-5">
              <SubjectQueue
                subjects={subjects}
                liveActiveElapsedSeconds={liveElapsedSeconds}
                actionLoading={actionLoading}
                onAddSubject={handleAddSubject}
                onSeedExample={handleSeedExample}
                onUpdateSubject={handleUpdateSubject}
                onSaveNotes={handleSaveNotes}
                onDeleteSubject={handleDeleteSubject}
                onReorderSubjects={handleReorderSubjects}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
