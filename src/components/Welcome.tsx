import { useEffect, useRef, useState } from "react";
import closedWall from "../assets/background-closed.png";

type Props = {
  onFirstTask: (name: string) => void;
};

export default function Welcome({ onFirstTask }: Props) {
  const [step, setStep] = useState<"intro" | "name">("intro");
  const [name, setName] = useState("");
  const nameBoxRef = useRef<HTMLTextAreaElement>(null);
  const canAdd = name.trim().length > 0;

  useEffect(() => {
    if (step !== "name") return;
    nameBoxRef.current?.focus();
  }, [step]);

  function resizeNameBox(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

  function onNameChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setName(e.target.value);
    resizeNameBox(e.target);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onFirstTask(trimmed);
  }

  return (
    <div className="stage welcome" style={{ backgroundImage: `url(${closedWall})` }}>
      <div className="welcome-panel">
        <h1 className="welcome-title">Taskies</h1>
        <p className="welcome-copy">Let's name your first Taskie</p>
        {step === "intro" ? (
          <button type="button" className="welcome-begin" onClick={() => setStep("name")}>
            Begin
          </button>
        ) : (
          <form className="welcome-add" onSubmit={submit}>
            <label className="welcome-add-label" htmlFor="welcome-task-name">
              Type a task that you need to do
            </label>
            <div className="welcome-add-row">
              <textarea
                id="welcome-task-name"
                ref={nameBoxRef}
                value={name}
                onChange={onNameChange}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={60}
                rows={1}
                placeholder="e.g. open a roth IRA"
                aria-label="Task that you need to do"
              />
              <button type="submit" aria-label="Add task" disabled={!canAdd}>
                +
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
