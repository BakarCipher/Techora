"use client";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { mutate, type Result, type MutationOperation } from "@/app/actions";
export function MutationForm({
  operation,
  children,
  className = "",
  success,
}: {
  operation: MutationOperation;
  children: React.ReactNode;
  className?: string;
  success?: string;
}) {
  const [state, action, pending] = useActionState<Result, FormData>(mutate, {});
  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.success && success) toast.success(success);
  }, [state, success]);
  return (
    <form
      action={action}
      className={className + " mutation-form"}
      aria-busy={pending}
    >
      <input type="hidden" name="operation" value={operation} />
      <fieldset disabled={pending} className="mutation-fields">
        {children}
      </fieldset>
      {state.error && (
        <span className="sr-only" role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}
