"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

/** Text that turns into an input on click. Enter / blur saves, Escape cancels. */
export function EditableText({
  value,
  onSave,
  className = "",
  editing: editingProp,
  onEditingChange,
  multiline = false,
}: {
  value: string;
  onSave: (v: string) => void;
  className?: string;
  editing?: boolean;
  onEditingChange?: (e: boolean) => void;
  multiline?: boolean;
}) {
  const [editingState, setEditingState] = useState(false);
  const editing = editingProp ?? editingState;
  const setEditing = (e: boolean) => {
    setEditingState(e);
    onEditingChange?.(e);
  };
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(value);
      requestAnimationFrame(() => {
        ref.current?.focus();
        ref.current?.select();
      });
    }
  }, [editing, value]);

  const commit = () => {
    const v = draft.trim();
    if (v && v !== value) onSave(v);
    setEditing(false);
  };

  if (editing) {
    const shared = {
      ref,
      value: draft,
      onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setDraft(e.target.value),
      onBlur: commit,
      onClick: (e: React.MouseEvent) => e.stopPropagation(),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") setEditing(false);
      },
      className: `w-full rounded-md border border-accent/50 bg-white px-1.5 -mx-1.5 py-0.5 outline-none ring-2 ring-accent/10 ${className}`,
    };
    return multiline ? <textarea rows={2} {...shared} /> : <input {...shared} />;
  }

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      className={`cursor-text rounded-md decoration-faint decoration-dashed underline-offset-4 hover:underline ${className}`}
    >
      {value}
    </span>
  );
}

/** Subtle grey tag on anything the AI added. ✓ confirms it, clicking the word edits it. */
export function InferredTag({ onConfirm, onEdit }: { onConfirm: () => void; onEdit?: () => void }) {
  return (
    <span className="inline-flex shrink-0 items-center overflow-hidden rounded-full border border-line bg-soft text-xs text-muted">
      <span
        role={onEdit ? "button" : undefined}
        onClick={(e) => {
          if (!onEdit) return;
          e.stopPropagation();
          onEdit();
        }}
        className={`py-0.5 pr-1 pl-2 ${onEdit ? "cursor-pointer hover:text-ink" : ""}`}
      >
        inferred
      </span>
      <button
        type="button"
        aria-label="Looks right"
        title="Looks right"
        onClick={(e) => {
          e.stopPropagation();
          onConfirm();
        }}
        className="grid h-5 w-5 place-items-center rounded-full text-faint transition-colors hover:bg-accent hover:text-white"
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </button>
    </span>
  );
}
