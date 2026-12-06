"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { cn } from "./cn";

const ModalContext = createContext<{ close: () => void } | null>(null);

/** Lets a form inside a popup close it, for example after a successful save. */
export function useModal() {
  return useContext(ModalContext);
}

const SIZES = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  size?: keyof typeof SIZES;
  /** Render on the page body. Needed when the popup is opened from the blurred title bar, which would otherwise trap its backdrop. Not for popups whose fields belong to a form outside them. */
  portal?: boolean;
  children: ReactNode;
};

/** A popup over the page: closes with Esc, the X or a click outside, and keeps the page from scrolling behind it. */
export function Modal({ open, onClose, title, description, icon, size = "md", portal = false, children }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      const first = panel.current?.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden]), select, textarea, button:not([data-close])");
      first?.focus();
    }, 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;
  const node = (
    <div className="overlay-in fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn("sheet-in flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl border border-line bg-white text-left text-base font-normal text-ink sm:rounded-xl", SIZES[size])}
      >
        <div className="flex items-start gap-3 border-b border-hairline px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold leading-6 text-ink">
              {icon && (
                <span className="flex shrink-0 [&_svg]:size-5" aria-hidden>
                  {icon}
                </span>
              )}
              <span className="min-w-0">{title}</span>
            </h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" data-close onClick={onClose} aria-label="Close" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-off hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <ModalContext.Provider value={{ close: onClose }}>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </ModalContext.Provider>
      </div>
    </div>
  );
  return portal ? createPortal(node, document.body) : node;
}

/** Padding for simple popup content. Wizards bring their own layout. */
export function ModalBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-5 py-5", className)}>{children}</div>;
}

type DialogButtonProps = {
  label: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  modalSize?: keyof typeof SIZES;
  /** Open straight away, for example when the page was reached through a "new" link. */
  defaultOpen?: boolean;
  children: ReactNode;
};

/** A button that opens its children in a popup. The usual way to create or edit something. */
export function DialogButton({ label, variant = "primary", size = "md", className, title, description, icon, modalSize, defaultOpen = false, children }: DialogButtonProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass(variant, size, className)}>
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} description={description} icon={icon} size={modalSize}>
        {children}
      </Modal>
    </>
  );
}
