import type { ReactNode, Ref } from "react";
import "./tutorial-callout.css";

export function TutorialCallout({ panel, label, title, text, id, step, children }: {
  panel: Ref<HTMLElement>; label: string; title: string; text: string; id: string;
  step?: string; children: ReactNode;
}) {
  return <aside ref={panel} className="ui-panel tutorial-pointer"
    hidden={!step} data-step={step} aria-label={label}>
    <div aria-live={step ? "polite" : undefined} aria-atomic={step ? "true" : undefined}>
      <strong>{title}</strong><p id={id}>{text}</p>
    </div>
    <div className="tutorial-buttons">{children}</div>
  </aside>;
}
