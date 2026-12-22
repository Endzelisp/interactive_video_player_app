'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Palette } from 'lucide-react';
import {
  applyDevTheme,
  DEFAULT_DEV_THEME_ID,
  DEV_THEME_STORAGE_KEY,
  DEV_THEMES,
} from '@/config/themes';

export function ThemeSwitcher() {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeThemeId, setActiveThemeId] = useState(DEFAULT_DEV_THEME_ID);

  useEffect(() => {
    let savedId = DEFAULT_DEV_THEME_ID;
    try {
      const stored = window.localStorage.getItem(DEV_THEME_STORAGE_KEY);
      if (stored && DEV_THEMES.some((t) => t.id === stored)) {
        savedId = stored;
      }
    } catch {
      // Ignore storage errors inside restricted iframes
    }
    const applied = applyDevTheme(savedId);
    setActiveThemeId(applied.id);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectTheme = (themeId: string) => {
    const applied = applyDevTheme(themeId);
    setActiveThemeId(applied.id);
    setIsOpen(false);
    try {
      window.localStorage.setItem(DEV_THEME_STORAGE_KEY, applied.id);
    } catch {
      // Ignore storage errors inside restricted iframes
    }
  };

  const activeTheme =
    DEV_THEMES.find((t) => t.id === activeThemeId) ?? DEV_THEMES[0];

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Preview color theme"
        className="inline-flex h-[42px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-surface px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
      >
        <Palette className="h-3.5 w-3.5 text-app-accent-text shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Themes</span>
        <span
          className="flex h-3 w-8 overflow-hidden rounded-[2px] border border-app-line/20 shrink-0"
          aria-hidden="true"
        >
          {activeTheme.swatches.slice(0, 4).map((hex) => (
            <span key={hex} className="h-full flex-1" style={{ backgroundColor: hex }} />
          ))}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-app-ink/60 transition-transform shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Color themes"
          className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-lg border border-app-line/[0.14] bg-app-surface p-1.5 shadow-2xl"
        >
          <p className="px-2.5 pb-1.5 pt-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-app-ink/45">
            Dev theme preview
          </p>
          <div className="flex flex-col gap-1">
            {DEV_THEMES.map((theme) => {
              const isSelected = theme.id === activeThemeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectTheme(theme.id)}
                  className={`flex w-full flex-col gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-app-line/[0.08] text-app-heading'
                      : 'text-app-ink/85 hover:bg-app-line/[0.05] hover:text-app-heading'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold">
                      {theme.name}
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-app-accent-text"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div
                    className="flex h-4 w-full overflow-hidden rounded-[3px] border border-app-line/15"
                    aria-hidden="true"
                  >
                    {theme.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-full flex-1"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
