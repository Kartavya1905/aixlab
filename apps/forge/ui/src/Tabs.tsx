import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface Tab<K extends string> { key: K; label: string; content: ReactNode }

/** All panels stay mounted, so switching never loses something half typed. */
export function Tabs<K extends string>({ tabs, active, onChange }: { tabs: Tab<K>[]; active: K; onChange: (key: K) => void }) {
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKeyDown = (event: KeyboardEvent) => {
    const at = tabs.findIndex((t) => t.key === active);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const { key } = tabs[(next + tabs.length) % tabs.length]!;
    onChange(key);
    buttons.current[key]?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label="AIxLab" className="tabs" onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" id={`tab-${t.key}`} aria-controls={`panel-${t.key}`} aria-selected={t.key === active}
            tabIndex={t.key === active ? 0 : -1} ref={(el) => { buttons.current[t.key] = el; }} onClick={() => onChange(t.key)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={t.key !== active}>{t.content}</div>)}
    </>
  );
}
