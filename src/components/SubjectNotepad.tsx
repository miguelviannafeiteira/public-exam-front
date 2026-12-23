"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { StickyNote, Check, Loader2, Save, AlertCircle } from "lucide-react";

interface SubjectNotepadProps {
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  notes: string;
  onSaveNotes: (id: string, notes: string) => Promise<void>;
  compact?: boolean;
}

type SaveStatus = "saved" | "dirty" | "saving" | "error";

export function SubjectNotepad({
  subjectId,
  subjectName,
  subjectColor,
  notes,
  onSaveNotes,
  compact = false,
}: SubjectNotepadProps) {
  const [draft, setDraft] = useState<string>(notes || "");
  const [status, setStatus] = useState<SaveStatus>("saved");

  const lastSavedRef = useRef<string>(notes || "");
  const draftRef = useRef<string>(notes || "");
  const subjectIdRef = useRef<string>(subjectId);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaveRef = useRef(onSaveNotes);

  useEffect(() => {
    onSaveRef.current = onSaveNotes;
  }, [onSaveNotes]);

  // Reset when switching to a different subject
  useEffect(() => {
    if (subjectIdRef.current !== subjectId) {
      // Flush previous subject's unsaved notes if any before switching
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (draftRef.current !== lastSavedRef.current) {
        const prevId = subjectIdRef.current;
        const prevDraft = draftRef.current;
        onSaveRef.current(prevId, prevDraft).catch(() => {});
      }

      subjectIdRef.current = subjectId;
      const incoming = notes || "";
      setDraft(incoming);
      draftRef.current = incoming;
      lastSavedRef.current = incoming;
      setStatus("saved");
    }
  }, [subjectId, notes]);

  // Sync external updates (e.g., edited from the other panel) when not actively dirty
  useEffect(() => {
    const incoming = notes || "";
    if (
      subjectIdRef.current === subjectId &&
      draftRef.current === lastSavedRef.current &&
      incoming !== lastSavedRef.current
    ) {
      setDraft(incoming);
      draftRef.current = incoming;
      lastSavedRef.current = incoming;
      setStatus("saved");
    }
  }, [notes, subjectId]);

  const performSave = useCallback(async (id: string, content: string) => {
    if (content === lastSavedRef.current && id === subjectIdRef.current) {
      setStatus("saved");
      return;
    }

    setStatus("saving");
    try {
      await onSaveRef.current(id, content);
      if (subjectIdRef.current === id) {
        lastSavedRef.current = content;
        setStatus(draftRef.current === content ? "saved" : "dirty");
      }
    } catch {
      if (subjectIdRef.current === id) {
        setStatus("error");
      }
    }
  }, []);

  // Flush unsaved changes on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (draftRef.current !== lastSavedRef.current) {
        onSaveRef.current(subjectIdRef.current, draftRef.current).catch(() => {});
      }
    };
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const nextValue = e.target.value;
    setDraft(nextValue);
    draftRef.current = nextValue;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    if (nextValue === lastSavedRef.current) {
      setStatus("saved");
      return;
    }

    setStatus("dirty");
    const targetId = subjectId;
    timerRef.current = setTimeout(() => {
      performSave(targetId, nextValue);
    }, 850);
  }

  function handleBlur() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (draftRef.current !== lastSavedRef.current) {
      performSave(subjectId, draftRef.current);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      performSave(subjectId, draftRef.current);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StickyNote
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: subjectColor }}
          />
          <span className="text-xs font-medium text-slate-300 truncate">
            Bloco de Notas · {subjectName}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status === "saving" && (
            <span className="inline-flex items-center gap-1 text-[11px] text-indigo-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              Salvando...
            </span>
          )}
          {status === "dirty" && (
            <button
              type="button"
              onClick={() => {
                if (timerRef.current) clearTimeout(timerRef.current);
                performSave(subjectId, draftRef.current);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-medium text-indigo-200 transition cursor-pointer"
            >
              <Save className="w-3 h-3" />
              Salvar agora
            </button>
          )}
          {status === "saved" && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400/80">
              <Check className="w-3 h-3" />
              Salvo
            </span>
          )}
          {status === "error" && (
            <button
              type="button"
              onClick={() => performSave(subjectId, draftRef.current)}
              className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline cursor-pointer"
            >
              <AlertCircle className="w-3 h-3" />
              Erro · Tentar novamente
            </button>
          )}
        </div>
      </div>

      <textarea
        value={draft}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        rows={compact ? 4 : 5}
        placeholder="Anote onde parou (ex.: PDF Aula 03, pág. 42), artigos para revisar, caderno de questões ou observações..."
        className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 leading-relaxed focus:border-indigo-500/70 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 resize-y"
      />
    </div>
  );
}
