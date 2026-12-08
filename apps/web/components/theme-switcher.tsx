"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@netmekan/ui";
import {
  applyAppearance,
  MODE_COOKIE,
  readCookie,
  setCookie,
  THEME_COOKIE,
  type ModePreference,
  type ThemeName,
} from "@/lib/theme";

export function ThemeSwitcher() {
  const t = useTranslations("Theme");
  const a11y = useTranslations("A11y");
  const [theme, setTheme] = useState<ThemeName>("modern");
  const [mode, setMode] = useState<ModePreference>("system");

  useEffect(() => {
    const storedMode = readCookie(MODE_COOKIE);
    if (storedMode === "system" || storedMode === "light" || storedMode === "dark") {
      setMode(storedMode);
    }
    const storedTheme = readCookie(THEME_COOKIE);
    if (storedTheme === "modern" || storedTheme === "portal") setTheme(storedTheme);
  }, []);

  function chooseMode(next: ModePreference) {
    setMode(next);
    setCookie(MODE_COOKIE, next);
    applyAppearance(theme, next);
  }

  function chooseTheme(next: ThemeName) {
    setTheme(next);
    setCookie(THEME_COOKIE, next);
    applyAppearance(next, mode);
  }

  const ModeIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={a11y("themeSwitcher")}>
          <ModeIcon aria-hidden="true" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("appearance")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => chooseTheme("modern")}>
          {theme === "modern" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <span className="size-4" />
          )}
          {t("modern")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => chooseTheme("portal")}>
          {theme === "portal" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <span className="size-4" />
          )}
          {t("portal")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t("mode")}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => chooseMode("system")}>
          {mode === "system" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <span className="size-4" />
          )}
          {t("system")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => chooseMode("light")}>
          {mode === "light" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <span className="size-4" />
          )}
          {t("light")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => chooseMode("dark")}>
          {mode === "dark" ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <span className="size-4" />
          )}
          {t("dark")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
