"use client";

import { useEffect, useRef } from "react";
import type { ModalSpec } from "./YearContext";
import { CloseIcon } from "./icons";

export function Modal({ spec, onClose }: { spec: ModalSpec; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("#modal-body input, #modal-body textarea, #modal-body select")?.focus();
    return () => d.close();
  }, []);

  return (
    // React's dev double-mount closes and reopens the dialog; its queued "close" event
    // then arrives while the dialog is open again, so only a real close counts.
    <dialog ref={ref} className="modal" onClose={() => { if (!ref.current?.open) onClose(); }}>
      <form
        className="p-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (spec.submit(new FormData(e.currentTarget)) === false) return;
          onClose();
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl">{spec.title}</h2>
          <button type="button" onClick={onClose} className="tap p-1 rounded-lg hover:bg-white/10" aria-label="Close">
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        <div id="modal-body" className="space-y-3">{spec.body}</div>
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost flex-1">{spec.cancelLabel ?? "Cancel"}</button>
          <button type="submit" className="btn flex-1" style={spec.danger ? { background: "#b42318" } : undefined}>
            {spec.okLabel ?? "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
