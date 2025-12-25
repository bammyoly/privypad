// src/components/MemePreviewModal.jsx
import React, { useEffect } from "react";
import { createPortal } from "react-dom";

const MemePreviewModal = ({ isOpen, onClose, meme }) => {
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !meme) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        // click outside closes
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-5xl rounded-3xl overflow-hidden border border-white/10 bg-gray-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10 bg-black/20">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-amber-400 font-black">Preview</p>
            <h3 className="text-xl font-black text-white truncate">{meme.title}</h3>
          </div>

          <button
            onClick={onClose}
            className="shrink-0 rounded-2xl px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black"
          >
            ✕ Close
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="rounded-3xl overflow-hidden border border-white/10 bg-black/20">
            <img
              src={meme.image}
              alt={meme.title}
              className="w-full max-h-[75vh] object-contain bg-black"
              draggable={false}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default MemePreviewModal;
