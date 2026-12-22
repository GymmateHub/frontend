import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import clsx from "clsx";
import { copyText } from "../../utils/clipboard";

type CopyState = "idle" | "copied" | "failed";

interface CopyButtonProps {
  text: string;
  /** What the button copies, e.g. "Copy code". */
  label: string;
  className?: string;
}

/**
 * A copy button that says what happened in place ("Copied", or "Couldn't copy"
 * when the browser refuses), then goes back to its label.
 */
export default function CopyButton({ text, label, className }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  const shown = state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : label;

  return (
    <>
      <button
        type="button"
        onClick={async () => setState((await copyText(text)) ? "copied" : "failed")}
        className={clsx("inline-flex items-center justify-center gap-1.5", className)}
      >
        {state === "copied" ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        <span>{shown}</span>
      </button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy. Select the text and copy it yourself." : ""}
      </span>
    </>
  );
}
