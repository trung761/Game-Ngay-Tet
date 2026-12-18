"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ModalAction = {
  label: string;
  onClick: () => void;
  variant?: "primary" | "danger" | "default";
  disabled?: boolean;
};

const variantClass: Record<NonNullable<ModalAction["variant"]>, string> = {
  primary: "bg-blue-600 text-white active:bg-blue-700",
  danger: "bg-red-600 text-white active:bg-red-700",
  default: "bg-slate-100 text-slate-800 active:bg-slate-200",
};

export function Modal({
  open,
  title,
  children,
  actions,
  onClose,
  full,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  actions?: ModalAction[];
  onClose: () => void;
  full?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  // Gắn thẳng vào <body>: nếu nằm trong phần tử có blur/transform (như thanh trên cùng),
  // "fixed" sẽ bám theo phần tử đó thay vì cả màn hình và hộp thoại bị lệch, bị cắt.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${
          full ? "h-[92dvh]" : "max-h-[90dvh]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="-mr-2 h-10 w-10 rounded-full text-2xl text-slate-500 active:bg-slate-100" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {actions && actions.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-200 px-4 pt-3 pb-safe">
            {actions.map((a) => (
              <button
                key={a.label}
                disabled={a.disabled}
                onClick={a.onClick}
                className={`h-12 rounded-xl text-base font-semibold disabled:opacity-40 ${variantClass[a.variant ?? "default"]}`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Hộp hỏi xác nhận trước khi xoá ván, có lựa chọn lưu vào lịch sử. */
export function ClearDialog({
  open,
  title,
  message,
  hasRounds,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  hasRounds: boolean;
  confirmLabel: string;
  onConfirm: (saveHistory: boolean) => void;
  onCancel: () => void;
}) {
  const actions: ModalAction[] = hasRounds
    ? [
        { label: `Lưu vào lịch sử rồi ${confirmLabel.toLowerCase()}`, onClick: () => onConfirm(true), variant: "primary" },
        { label: `${confirmLabel}, không lưu`, onClick: () => onConfirm(false), variant: "danger" },
        { label: "Huỷ", onClick: onCancel },
      ]
    : [
        { label: confirmLabel, onClick: () => onConfirm(false), variant: "primary" },
        { label: "Huỷ", onClick: onCancel },
      ];
  return (
    <Modal open={open} title={title} actions={actions} onClose={onCancel}>
      <p className="text-slate-700">{message}</p>
    </Modal>
  );
}
