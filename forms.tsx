"use client";
import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { useEffect } from "react";
import type { Result } from "@/app/actions";
import { Button } from "./ui/button";
export function Submit({
  children = "Save changes",
  variant = "default",
  size = "default",
  className,
}: {
  children?: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      disabled={pending}
      loading={pending}
      variant={variant}
      size={size}
      className={className}
    >
      {children}
    </Button>
  );
}
export function ActionForm({
  action,
  children,
  label = "Save changes",
  className = "",
}: {
  action: (s: Result, f: FormData) => Promise<Result>;
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const submitted = useRef<FormData | null>(null);
  useEffect(() => {
    if (state.success) toast.success(state.success);
    if (state.error && submitted.current && ref.current) {
      for (const element of Array.from(ref.current.elements)) {
        if (
          element instanceof HTMLInputElement &&
          element.type !== "file" &&
          element.type !== "hidden"
        ) {
          if (element.type === "checkbox" || element.type === "radio")
            element.checked = submitted.current
              .getAll(element.name)
              .includes(element.value);
          else
            element.value = String(submitted.current.get(element.name) ?? "");
        }
        if (element instanceof HTMLTextAreaElement)
          element.value = String(submitted.current.get(element.name) ?? "");
        if (element instanceof HTMLSelectElement)
          for (const option of Array.from(element.options))
            option.selected = submitted.current
              .getAll(element.name)
              .includes(option.value);
      }
      ref.current.querySelector<HTMLElement>("[role=alert]")?.focus();
    }
  }, [state]);
  return (
    <form
      ref={ref}
      action={formAction}
      onSubmit={(e) => {
        submitted.current = new FormData(e.currentTarget);
      }}
      className={"form " + className}
    >
      {children}
      {state.error && (
        <p role="alert" tabIndex={-1} className="error">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="success">
          {state.success}
        </p>
      )}
      <Submit>{label}</Submit>
    </form>
  );
}
export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}
