"use client";

import React, { useId, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  GripVertical,
  BookOpen,
  Wand2,
  StickyNote,
} from "lucide-react";
import { Subject } from "@/lib/api";
import {
  formatClock,
  formatHumanDuration,
  formatMinutesLabel,
} from "@/lib/format";
import { SubjectNotepad } from "@/components/SubjectNotepad";

const PRESET_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#8b5cf6",
  "#f97316",
  "#3b82f6",
];

const QUICK_MINUTES = [30, 45, 60, 90, 120];

interface SortableSubjectCardProps {
  subject: Subject;
  index: number;
  liveActiveElapsedSeconds: number;
  actionLoading: boolean;
  isEditing: boolean;
  isNotesOpen: boolean;
  editName: string;
  editDuration: string;
  editColor: string;
  onEditNameChange: (val: string) => void;
  onEditDurationChange: (val: string) => void;
  onEditColorChange: (val: string) => void;
  onStartEdit: (subject: Subject) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string) => void;
  onToggleNotes: (id: string) => void;
  onSaveNotes: (id: string, notes: string) => Promise<void>;
  onDeleteSubject: (id: string) => void;
}

function SortableSubjectCard({
  subject,
  index,
  liveActiveElapsedSeconds,
  actionLoading,
  isEditing,
  isNotesOpen,
  editName,
  editDuration,
  editColor,
  onEditNameChange,
  onEditDurationChange,
  onEditColorChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleNotes,
  onSaveNotes,
  onDeleteSubject,
}: SortableSubjectCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: subject._id,
    disabled: isEditing,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isCurrent = index === 0;
  const isNext = index === 1;
  const hasNotes = Boolean(subject.notes?.trim());

  const totalSecs = subject.durationMinutes * 60;
  const elapsedSecs = isCurrent
    ? liveActiveElapsedSeconds
    : subject.effectiveElapsedSeconds;
  const remainingSecs = Math.max(0, totalSecs - elapsedSecs);
  const pct = Math.min(
    100,
    Math.round((elapsedSecs / Math.max(1, totalSecs)) * 100)
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border p-4 transition-colors ${
        isDragging
          ? "z-30 relative border-indigo-400 bg-slate-800/95 shadow-2xl shadow-black/60 ring-2 ring-indigo-500/40"
          : isCurrent
          ? "border-indigo-500/50 bg-slate-800/75 shadow-lg shadow-indigo-950/30"
          : "border-slate-800/90 bg-slate-950/50 hover:border-slate-700/80"
      }`}
    >
      {isEditing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-8">
              <label className="block text-[11px] text-slate-400 mb-1">
                Nome da matéria
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => onEditNameChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-slate-400 mb-1">
                Tempo (min)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={editDuration}
                onChange={(e) => onEditDurationChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onEditColorChange(c)}
                  className={`h-5 w-5 rounded-full transition cursor-pointer ${
                    editColor === c
                      ? "scale-110 ring-2 ring-white"
                      : "opacity-65 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancelEdit}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onSaveEdit(subject._id)}
                disabled={actionLoading}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                Salvar
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-start gap-2.5">
            {/* Drag Handle */}
            <button
              type="button"
              {...attributes}
              {...listeners}
              title="Arraste para alterar a ordem no ciclo"
              aria-label={`Arrastar ${subject.name}`}
              className="mt-0.5 p-1.5 -ml-1.5 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none transition shrink-0"
            >
              <GripVertical className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {isCurrent ? (
                  <span className="rounded-md bg-indigo-500/20 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                    1º · VEZ ATUAL
                  </span>
                ) : isNext ? (
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    2º · PRÓXIMA
                  </span>
                ) : (
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                    {index + 1}º NA FILA
                  </span>
                )}

                <span className="text-xs font-medium text-slate-400">
                  {formatMinutesLabel(subject.durationMinutes)}
                </span>

                {elapsedSecs > 0 && (
                  <span className="rounded-md bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                    Faltam {formatClock(remainingSecs)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: subject.color }}
                />
                <h4 className="font-semibold text-white truncate text-base">
                  {subject.name}
                </h4>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>
                  Ciclos concluídos:{" "}
                  <strong className="text-slate-300 font-medium">
                    {subject.completedCycles}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Total acumulado:{" "}
                  <strong className="text-slate-300 font-medium">
                    {formatHumanDuration(subject.totalStudiedSeconds)}
                  </strong>
                </span>
              </div>

              {/* Collapsed Notes Preview */}
              {!isNotesOpen && hasNotes && (
                <button
                  type="button"
                  onClick={() => onToggleNotes(subject._id)}
                  className="mt-2.5 w-full text-left rounded-xl border border-slate-800/90 bg-slate-900/70 hover:border-slate-700 px-3 py-2 text-xs text-slate-300 transition flex items-start gap-2 cursor-pointer"
                  title="Clique para abrir o bloco de notas"
                >
                  <StickyNote
                    className="w-3.5 h-3.5 mt-0.5 shrink-0"
                    style={{ color: subject.color }}
                  />
                  <span className="line-clamp-2 whitespace-pre-line leading-relaxed">
                    {subject.notes}
                  </span>
                </button>
              )}
            </div>

            {/* Notes, Edit & Delete Buttons */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onToggleNotes(subject._id)}
                title={
                  isNotesOpen
                    ? "Fechar bloco de notas"
                    : "Abrir bloco de notas desta matéria"
                }
                className={`relative p-1.5 rounded-lg transition cursor-pointer ${
                  isNotesOpen
                    ? "bg-indigo-500/20 text-indigo-300"
                    : hasNotes
                    ? "text-indigo-300 hover:bg-slate-800"
                    : "text-slate-400 hover:text-indigo-300 hover:bg-slate-800"
                }`}
              >
                <StickyNote className="w-4 h-4" />
                {hasNotes && !isNotesOpen && (
                  <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-indigo-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onStartEdit(subject)}
                disabled={actionLoading}
                title="Editar nome e tempo"
                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition cursor-pointer disabled:opacity-40"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSubject(subject._id)}
                disabled={actionLoading}
                title="Remover matéria do ciclo"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Partial progress bar if already started */}
          {elapsedSecs > 0 && (
            <div className="mt-3">
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: subject.color,
                  }}
                />
              </div>
            </div>
          )}

          {/* Expanded Notepad inside card */}
          {isNotesOpen && (
            <div className="mt-3.5">
              <SubjectNotepad
                compact
                subjectId={subject._id}
                subjectName={subject.name}
                subjectColor={subject.color}
                notes={subject.notes || ""}
                onSaveNotes={onSaveNotes}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface SubjectQueueProps {
  subjects: Subject[];
  liveActiveElapsedSeconds: number;
  actionLoading: boolean;
  onAddSubject: (payload: {
    name: string;
    durationMinutes: number;
    color: string;
  }) => Promise<void>;
  onSeedExample: () => Promise<void>;
  onUpdateSubject: (
    id: string,
    payload: { name: string; durationMinutes: number; color: string }
  ) => Promise<void>;
  onSaveNotes: (id: string, notes: string) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onReorderSubjects: (orderedSubjects: Subject[]) => Promise<void>;
}

export function SubjectQueue({
  subjects,
  liveActiveElapsedSeconds,
  actionLoading,
  onAddSubject,
  onSeedExample,
  onUpdateSubject,
  onSaveNotes,
  onDeleteSubject,
  onReorderSubjects,
}: SubjectQueueProps) {
  const dndContextId = useId();
  const [name, setName] = useState("");
  const [durationMinutes, setDurationMinutes] = useState<string>("45");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDuration, setEditDuration] = useState<string>("45");
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);

  // Open notepads set
  const [openNotesIds, setOpenNotesIds] = useState<Record<string, boolean>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function toggleNotes(id: string) {
    setOpenNotesIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    const parsed = Number(durationMinutes);
    if (!trimmed || !Number.isFinite(parsed) || parsed < 1) return;

    setSubmitting(true);
    try {
      await onAddSubject({
        name: trimmed,
        durationMinutes: Math.round(parsed),
        color,
      });
      setName("");
      const nextColor =
        PRESET_COLORS[(subjects.length + 1) % PRESET_COLORS.length];
      setColor(nextColor);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(subject: Subject) {
    setEditingId(subject._id);
    setEditName(subject.name);
    setEditDuration(String(subject.durationMinutes));
    setEditColor(subject.color || PRESET_COLORS[0]);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(id: string) {
    const trimmed = editName.trim();
    const parsed = Number(editDuration);
    if (!trimmed || !Number.isFinite(parsed) || parsed < 1) return;

    await onUpdateSubject(id, {
      name: trimmed,
      durationMinutes: Math.round(parsed),
      color: editColor,
    });
    setEditingId(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = subjects.findIndex((s) => s._id === String(active.id));
    const newIndex = subjects.findIndex((s) => s._id === String(over.id));

    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(subjects, oldIndex, newIndex).map(
      (subj, idx) => ({
        ...subj,
        order: idx,
      })
    );

    onReorderSubjects(reordered);
  }

  return (
    <div className="space-y-6">
      {/* Add Subject Card */}
      <div className="rounded-3xl border border-slate-800/90 bg-slate-900/70 p-6 shadow-xl shadow-black/25">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
              <Plus className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white">
              Adicionar Matéria ao Ciclo
            </h3>
          </div>

          {subjects.length === 0 && (
            <button
              type="button"
              onClick={onSeedExample}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/25 rounded-xl px-3 py-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Carregar exemplo (4 matérias)
            </button>
          )}
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Nome da Matéria
              </label>
              <input
                type="text"
                placeholder="Ex.: Português, Direito Administrativo..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Tempo (min)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Presets + Color + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Rápido:</span>
              {QUICK_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(String(mins))}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    Number(durationMinutes) === mins
                      ? "bg-indigo-500/25 text-indigo-200 border border-indigo-500/40"
                      : "bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-800"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Selecionar cor ${c}`}
                  className={`h-5 w-5 rounded-full transition transform cursor-pointer ${
                    color === c
                      ? "scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900"
                      : "opacity-70 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || actionLoading || !name.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 text-sm shadow-md shadow-indigo-600/20 transition cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Adicionar no Fim do Ciclo
          </button>
        </form>
      </div>

      {/* Queue List Card */}
      <div className="rounded-3xl border border-slate-800/90 bg-slate-900/70 p-6 shadow-xl shadow-black/25">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                Fila do Ciclo de Estudos
              </h3>
              <p className="text-xs text-slate-400">
                Arraste pelo ícone lateral para reordenar ou abra o bloco de notas
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
            {subjects.length} {subjects.length === 1 ? "matéria" : "matérias"}
          </span>
        </div>

        {subjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
            Nenhuma matéria cadastrada. Adicione acima ou clique em{" "}
            <span className="text-slate-300 font-medium">
              Carregar exemplo
            </span>{" "}
            para testar agora.
          </div>
        ) : (
          <DndContext
            id={dndContextId}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={subjects.map((s) => s._id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {subjects.map((subject, index) => (
                  <SortableSubjectCard
                    key={subject._id}
                    subject={subject}
                    index={index}
                    liveActiveElapsedSeconds={liveActiveElapsedSeconds}
                    actionLoading={actionLoading}
                    isEditing={editingId === subject._id}
                    isNotesOpen={Boolean(openNotesIds[subject._id])}
                    editName={editName}
                    editDuration={editDuration}
                    editColor={editColor}
                    onEditNameChange={setEditName}
                    onEditDurationChange={setEditDuration}
                    onEditColorChange={setEditColor}
                    onStartEdit={startEdit}
                    onCancelEdit={cancelEdit}
                    onSaveEdit={saveEdit}
                    onToggleNotes={toggleNotes}
                    onSaveNotes={onSaveNotes}
                    onDeleteSubject={onDeleteSubject}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
