"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { fromHex, parseColor, readableTextOn, toHex } from "@/lib/color";

type PreviewMode = "dashboard" | "landing" | "mobile";

export function UiPreview() {
  const [mode, setMode] = useState<PreviewMode>("dashboard");
  const [bgText, setBgText] = useState("#f8fafc");
  const [surfaceText, setSurfaceText] = useState("#ffffff");
  const [textText, setTextText] = useState("#0f172a");
  const [primaryText, setPrimaryText] = useState("#2563eb");
  const [accentText, setAccentText] = useState("#f97316");

  const bg = toHex(parseColor(bgText) ?? fromHex("#f8fafc"));
  const surface = toHex(parseColor(surfaceText) ?? fromHex("#ffffff"));
  const fg = toHex(parseColor(textText) ?? fromHex("#0f172a"));
  const primary = toHex(parseColor(primaryText) ?? fromHex("#2563eb"));
  const accent = toHex(parseColor(accentText) ?? fromHex("#f97316"));
  const onPrimary = readableTextOn(fromHex(primary));
  const onAccent = readableTextOn(fromHex(accent));

  return (
    <div className="flex flex-col gap-6">
      <div className="border-line bg-surface flex flex-wrap items-end justify-between gap-4 rounded-xl border p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ["Background", bgText, setBgText, bg],
            ["Surface", surfaceText, setSurfaceText, surface],
            ["Text", textText, setTextText, fg],
            ["Primary", primaryText, setPrimaryText, primary],
            ["Accent", accentText, setAccentText, accent],
          ].map(([label, val, setter, hex]) => (
            <label key={label as string} className="flex flex-col gap-1">
              <span className="text-muted text-xs font-medium">
                {label as string}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className="border-line size-6 shrink-0 rounded-sm border"
                  style={{ backgroundColor: hex as string }}
                />
                <TextInput
                  mono
                  value={val as string}
                  onChange={(e) =>
                    (setter as (v: string) => void)(e.target.value)
                  }
                  className="w-24"
                />
              </div>
            </label>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              ["dashboard", "Dashboard"],
              ["landing", "Landing"],
              ["mobile", "Mobile"],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              size="sm"
              variant={mode === id ? "primary" : "secondary"}
              onClick={() => setMode(id)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div
        className="border-line rounded-xl border p-6"
        style={{ backgroundColor: bg, color: fg }}
      >
        {mode === "dashboard" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold">Analytics Overview</span>
              <span
                className="rounded-md px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: primary, color: onPrimary }}
              >
                New Report
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ["Active Users", "14,820", "+12.4%"],
                ["Conversion", "4.8%", "+0.6%"],
                ["Revenue", "$48,200", "+18.1%"],
              ].map(([title, stat, delta]) => (
                <div
                  key={title}
                  className="rounded-lg border border-black/10 p-4"
                  style={{ backgroundColor: surface }}
                >
                  <p className="text-xs opacity-70">{title}</p>
                  <p className="mt-1 text-2xl font-semibold">{stat}</p>
                  <span
                    className="mt-2 inline-block rounded px-1.5 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: accent, color: onAccent }}
                  >
                    {delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {mode === "landing" ? (
          <div className="flex flex-col items-start gap-4 py-6">
            <span
              className="rounded-full px-3 py-1 text-xs font-medium"
              style={{ backgroundColor: accent, color: onAccent }}
            >
              Version 2.0
            </span>
            <h2 className="max-w-lg text-3xl font-semibold tracking-tight">
              Design systems built on perceptual color math.
            </h2>
            <p className="max-w-md text-sm opacity-80">
              Preview how your background, surface, primary, and accent tokens
              feel together before shipping.
            </p>
            <div className="flex gap-2">
              <span
                className="rounded-md px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: primary, color: onPrimary }}
              >
                Get Started
              </span>
              <span
                className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: surface }}
              >
                Learn More
              </span>
            </div>
          </div>
        ) : null}

        {mode === "mobile" ? (
          <div
            className="mx-auto flex w-72 flex-col gap-3 rounded-2xl border border-black/15 p-4"
            style={{ backgroundColor: surface }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Inbox</span>
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{ backgroundColor: accent, color: onAccent }}
              >
                3 new
              </span>
            </div>
            {["Design review", "Palette export", "Contrast audit"].map(
              (item) => (
                <div
                  key={item}
                  className="rounded-lg p-3 text-sm"
                  style={{ backgroundColor: bg }}
                >
                  {item}
                </div>
              ),
            )}
            <span
              className="mt-1 rounded-md py-2 text-center text-sm font-medium"
              style={{ backgroundColor: primary, color: onPrimary }}
            >
              Compose
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
