"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert, FileText, LoaderCircle, Upload } from "lucide-react";
import type { ProfileUploadResult } from "@/actions/candidate";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

type Doc = { id: number; filename: string };

/**
 * One document the profile asks for: what it is, whether it is uploaded, and a button that
 * uploads the file the moment it is picked. Used for the photograph, CNIC copy and CV, and
 * for the certificate or letter inside each qualification and job.
 */
export function FileSlot({
  upload,
  kind,
  title,
  formats,
  note,
  docLabel,
  current,
  required = true,
  photo,
  limitMb,
  onUploaded,
  className,
}: {
  upload: (fd: FormData) => Promise<ProfileUploadResult>;
  kind: string;
  title: string;
  formats: string;
  note?: string;
  /** The name the file is kept under, such as "Degree certificate: MS Physics". */
  docLabel?: string;
  current?: Doc | null;
  required?: boolean;
  photo?: boolean;
  limitMb: number;
  onUploaded?: (doc: Doc) => void;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [doc, setDoc] = useState<Doc | null>(current ?? null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = doc ?? current ?? null;
  const accept = photo ? ".jpg,.jpeg,.png,image/jpeg,image/png" : ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

  const pick = (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (file.size > limitMb * 1024 * 1024) {
      setError(`${file.name} is larger than ${limitMb} MB. Choose a smaller file.`);
      return;
    }
    const fd = new FormData();
    fd.set("kind", kind);
    fd.set("file", file);
    if (docLabel) fd.set("label", docLabel);
    start(async () => {
      const r = await upload(fd);
      if (input.current) input.current.value = "";
      if (!r.ok) return setError(r.error);
      setDoc(r.doc);
      onUploaded?.(r.doc);
    });
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white px-3 py-3", className)}>
      {photo && shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/avatar?v=${shown.id}`} alt="Your photograph" width={44} height={56} className="h-14 w-11 shrink-0 rounded-md border border-line object-cover" />
      ) : (
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-5", shown ? "bg-tint text-teal-dark" : "bg-off text-muted")}>
          <FileText aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-base font-medium text-ink">
          {title}
          <Badge tone={required ? (shown ? "success" : "warning") : "neutral"}>{shown ? "Uploaded" : required ? "Required" : "Optional"}</Badge>
        </p>
        {shown ? (
          <a href={`/api/files/${shown.id}`} target="_blank" rel="noreferrer" className="block truncate text-sm">
            {shown.filename}
          </a>
        ) : (
          <p className="text-sm text-muted">
            {formats}, up to {limitMb} MB{note ? `. ${note}` : ""}
          </p>
        )}
        {error && (
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-danger" role="alert">
            <CircleAlert className="size-4 shrink-0" aria-hidden /> {error}
          </p>
        )}
      </div>
      <label htmlFor={id} className={cn(buttonClass(shown ? "ghost" : "secondary", "sm"), "cursor-pointer", pending && "pointer-events-none opacity-70")}>
        {pending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Upload aria-hidden />}
        {pending ? "Uploading…" : shown ? "Replace" : "Upload"}
      </label>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label={`${shown ? "Replace" : "Upload"} ${title.toLowerCase()}`}
        disabled={pending}
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}
