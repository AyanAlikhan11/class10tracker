"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { getDaysRemaining } from "@/lib/utils";
import { Chapter, StudentChapterProgress, Subject } from "@/types";
import {
  Target,
  CalendarDays,
  Gauge,
  TrendingUp,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Info,
  Loader2,
  Clock,
} from "lucide-react";

const SUBJECT_BAR_COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-violet-500",
  "bg-pink-500",
];

const STATUS_ORDER: Record<string, number> = {
  pyqs_solved: 0,
  ncert_read: 1,
  not_started: 2,
  mastered: 3,
};

const DEFAULT_EXAM_DATE = "2027-02-15";

interface TargetRoadmapProps {
  targetPercentage: number;
  boardExamDate?: string;
  dailyAvailableMinutes?: number;
  chapters: Chapter[];
  progressList: StudentChapterProgress[];
  subjects: Subject[];
  canSave?: boolean;
  onSaveTarget?: (value: number) => Promise<void>;
}

interface StatTileProps {
  icon: React.ElementType;
  label: string;
  value: string;
  sub: string;
  accent: string;
}

function StatTile({ icon: Icon, label, value, sub, accent }: StatTileProps) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <Icon className={`h-3.5 w-3.5 ${accent}`} />
        <span>{label}</span>
      </div>
      <div className="mt-1 font-heading text-xl font-black text-[#0F172A]">{value}</div>
      <div className="text-[10px] font-medium text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}

export function TargetRoadmap({
  targetPercentage,
  boardExamDate,
  dailyAvailableMinutes = 120,
  chapters,
  progressList,
  subjects,
  canSave = false,
  onSaveTarget,
}: TargetRoadmapProps) {
  const [draftTarget, setDraftTarget] = useState(targetPercentage || 90);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setDraftTarget(targetPercentage || 90);
  }, [targetPercentage]);

  const chapterIdSet = useMemo(() => new Set(chapters.map((c) => c.id)), [chapters]);

  const masteredChapters = useMemo(
    () =>
      progressList.filter(
        (p) => chapterIdSet.has(p.chapterId) && p.status === "mastered"
      ).length,
    [progressList, chapterIdSet]
  );

  const masteredLast7 = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return progressList.filter(
      (p) =>
        chapterIdSet.has(p.chapterId) &&
        p.status === "mastered" &&
        new Date(p.updatedAt).getTime() >= cutoff
    ).length;
  }, [progressList, chapterIdSet]);

  const totalChapters = chapters.length;
  const daysLeft = getDaysRemaining(boardExamDate || DEFAULT_EXAM_DATE) ?? 0;
  const weeksLeft = Math.max(1, Math.ceil(daysLeft / 7));

  const targetChapters = totalChapters
    ? Math.ceil((totalChapters * draftTarget) / 100)
    : 0;
  const remainingToTarget = Math.max(0, targetChapters - masteredChapters);
  const requiredPerWeek = remainingToTarget
    ? Math.ceil(remainingToTarget / weeksLeft)
    : 0;
  const requiredPerDay = daysLeft > 0 ? remainingToTarget / daysLeft : 0;

  const masteredChapterIds = useMemo(
    () =>
      new Set(
        progressList
          .filter((p) => p.status === "mastered")
          .map((p) => p.chapterId)
      ),
    [progressList]
  );

  const remainingChapters = useMemo(
    () => chapters.filter((c) => !masteredChapterIds.has(c.id)),
    [chapters, masteredChapterIds]
  );

  const avgHoursPerChapter = useMemo(() => {
    const hours = remainingChapters
      .map((c) => c.estimatedStudyHours)
      .filter((h): h is number => typeof h === "number" && h > 0);
    if (!hours.length) return null;
    return hours.reduce((sum, h) => sum + h, 0) / hours.length;
  }, [remainingChapters]);

  const minutesPerDayNeeded =
    avgHoursPerChapter !== null
      ? Math.ceil(requiredPerDay * avgHoursPerChapter * 60)
      : null;

  const overloaded =
    minutesPerDayNeeded !== null &&
    dailyAvailableMinutes > 0 &&
    minutesPerDayNeeded > dailyAvailableMinutes * 1.1;

  const status = useMemo(() => {
    if (remainingToTarget === 0) {
      return {
        label: "Syllabus target secured",
        tone: "emerald" as const,
        message: `You have mastered enough chapters for a ${draftTarget}% plan. Keep revising and solving PYQs to protect it.`,
      };
    }
    if (daysLeft === 0) {
      return {
        label: "Exam window reached",
        tone: "rose" as const,
        message: "Your board exam date has arrived. Focus on revision and past papers.",
      };
    }
    if (masteredLast7 >= requiredPerWeek) {
      return {
        label: "On track",
        tone: "emerald" as const,
        message: `You mastered ${masteredLast7} chapter${masteredLast7 === 1 ? "" : "s"} this week, meeting your ${requiredPerWeek}/week pace.`,
      };
    }
    if (masteredLast7 > 0) {
      return {
        label: "Needs a small push",
        tone: "amber" as const,
        message: `You mastered ${masteredLast7} this week. Aim for ${requiredPerWeek} per week to stay on schedule.`,
      };
    }
    return {
      label: "Set your pace",
      tone: "blue" as const,
      message: `Master ${requiredPerWeek} chapter${requiredPerWeek === 1 ? "" : "s"} per week to reach your target comfortably.`,
    };
  }, [remainingToTarget, daysLeft, masteredLast7, requiredPerWeek, draftTarget]);

  const toneStyles = {
    emerald: {
      chip: "bg-emerald-50 text-emerald-700 border-emerald-200",
      box: "bg-emerald-50/60 border-emerald-200/70 text-emerald-900",
      icon: "text-emerald-600",
    },
    amber: {
      chip: "bg-amber-50 text-amber-700 border-amber-200",
      box: "bg-amber-50/60 border-amber-200/70 text-amber-900",
      icon: "text-amber-600",
    },
    rose: {
      chip: "bg-rose-50 text-rose-700 border-rose-200",
      box: "bg-rose-50/60 border-rose-200/70 text-rose-900",
      icon: "text-rose-600",
    },
    blue: {
      chip: "bg-blue-50 text-blue-700 border-blue-200",
      box: "bg-blue-50/60 border-blue-200/70 text-blue-900",
      icon: "text-blue-600",
    },
  };

  const targetProgressPct = targetChapters
    ? Math.min(100, Math.round((masteredChapters / targetChapters) * 100))
    : 0;

  const projectedMastered = Math.min(
    totalChapters,
    masteredChapters + masteredLast7 * weeksLeft
  );
  const projectedPct = totalChapters
    ? Math.round((projectedMastered / totalChapters) * 100)
    : 0;

  const subjectRoadmap = useMemo(
    () =>
      subjects.map((subject, index) => {
        const subjectChapters = chapters.filter((c) => c.subjectId === subject.id);
        const total = subjectChapters.length;
        const mastered = progressList.filter(
          (p) => p.subjectId === subject.id && p.status === "mastered"
        ).length;
        const subjectTarget = total
          ? Math.ceil((total * draftTarget) / 100)
          : 0;
        const remaining = Math.max(0, subjectTarget - mastered);
        const perWeek = remaining ? Math.ceil(remaining / weeksLeft) : 0;
        return {
          id: subject.id,
          name: subject.name.replace(/\s*\(.*\)$/, ""),
          total,
          mastered,
          subjectTarget,
          remaining,
          perWeek,
          barColor: SUBJECT_BAR_COLORS[index % SUBJECT_BAR_COLORS.length],
        };
      }),
    [subjects, chapters, progressList, draftTarget, weeksLeft]
  );

  const nextChapters = useMemo(() => {
    return chapters
      .map((chapter) => ({
        chapter,
        progress: progressList.find((p) => p.chapterId === chapter.id),
        subject: subjects.find((s) => s.id === chapter.subjectId),
      }))
      .filter((item) => item.subject && item.progress?.status !== "mastered")
      .sort((a, b) => {
        const weightDiff =
          (b.chapter.officialWeightageMarks || 0) -
          (a.chapter.officialWeightageMarks || 0);
        if (weightDiff !== 0) return weightDiff;
        const aOrder = STATUS_ORDER[a.progress?.status || "not_started"] ?? 2;
        const bOrder = STATUS_ORDER[b.progress?.status || "not_started"] ?? 2;
        return aOrder - bOrder;
      })
      .slice(0, 3);
  }, [chapters, progressList, subjects]);

  const handleSave = async () => {
    if (!onSaveTarget || !canSave) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveTarget(draftTarget);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error("Could not save target percentage:", err);
      setSaveError("Could not save your target. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!totalChapters) return null;

  return (
    <Card
      id="roadmap"
      className="p-5 sm:p-6 rounded-2xl border-slate-200/80 bg-white"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 shrink-0">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold font-heading text-[#0F172A]">
                Target Score Roadmap
              </h2>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                New
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              A transparent weekly plan to reach your target, built from your real syllabus progress.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${toneStyles[status.tone].chip}`}
          >
            {status.tone === "emerald" ? (
              <CheckCircle2 className={`h-3.5 w-3.5 ${toneStyles[status.tone].icon}`} />
            ) : (
              <AlertTriangle className={`h-3.5 w-3.5 ${toneStyles[status.tone].icon}`} />
            )}
            {status.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-600">
            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
            {daysLeft} days
          </span>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          icon={Target}
          label="Your target"
          value={`${draftTarget}%`}
          sub="adjust below to test a new goal"
          accent="text-indigo-500"
        />
        <StatTile
          icon={TrendingUp}
          label="Chapters to master"
          value={`${remainingToTarget}`}
          sub={`of ${targetChapters} target chapters`}
          accent="text-blue-500"
        />
        <StatTile
          icon={Gauge}
          label="Required pace"
          value={`${requiredPerWeek}/wk`}
          sub={`~${requiredPerDay.toFixed(1)} chapter/day`}
          accent="text-emerald-500"
        />
        <StatTile
          icon={Clock}
          label="Daily study load"
          value={minutesPerDayNeeded !== null ? `~${minutesPerDayNeeded}m` : "—"}
          sub={`you have ${dailyAvailableMinutes}m/day`}
          accent={overloaded ? "text-amber-500" : "text-violet-500"}
        />
      </div>

      {/* Progress */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>
            Mastered {masteredChapters} of {targetChapters} target chapters
          </span>
          <span className="text-slate-900">{targetProgressPct}%</span>
        </div>
        <div className="mt-2 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all"
            style={{ width: `${Math.max(targetProgressPct, 2)}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Current pace:{" "}
            <strong className="text-slate-800">
              {masteredLast7} chapter{masteredLast7 === 1 ? "" : "s"} this week
            </strong>
          </span>
          <span>
            Projected by boards:{" "}
            <strong className="text-slate-800">{projectedPct}% syllabus</strong>
          </span>
        </div>
      </div>

      {/* Status message */}
      <div
        className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 ${toneStyles[status.tone].box}`}
      >
        {status.tone === "emerald" ? (
          <CheckCircle2 className={`h-4 w-4 shrink-0 mt-0.5 ${toneStyles[status.tone].icon}`} />
        ) : (
          <AlertTriangle className={`h-4 w-4 shrink-0 mt-0.5 ${toneStyles[status.tone].icon}`} />
        )}
        <span className="leading-relaxed">
          {status.message}
          {overloaded && (
            <span className="block mt-1 font-semibold">
              This pace needs about {minutesPerDayNeeded} minutes a day, which is more than your{" "}
              {dailyAvailableMinutes}-minute daily goal. Consider a slightly lower target or adding study time.
            </span>
          )}
        </span>
      </div>

      {/* Target slider */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <label
              htmlFor="target-slider"
              className="text-xs font-bold text-slate-700"
            >
              What if I aim higher?
            </label>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Drag to see the weekly pace needed for a different target.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-black font-heading text-indigo-600">
              {draftTarget}%
            </span>
            {canSave && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || draftTarget === (targetPercentage || 90)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {saved ? "Saved" : "Save target"}
              </button>
            )}
          </div>
        </div>
        <input
          id="target-slider"
          type="range"
          min={60}
          max={100}
          step={1}
          value={draftTarget}
          onChange={(e) => setDraftTarget(Number(e.target.value))}
          className="mt-3 w-full cursor-pointer accent-indigo-600"
          aria-label="Target percentage"
        />
        <div className="flex justify-between text-[10px] font-semibold text-slate-400 mt-1">
          <span>60%</span>
          <span>80%</span>
          <span>100%</span>
        </div>
        {saveError && (
          <p className="mt-2 text-[11px] font-semibold text-rose-600">{saveError}</p>
        )}
      </div>

      {/* Subject roadmap */}
      <div className="mt-5">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Subject-wise weekly quota
          </h3>
          <Link
            href="/syllabus"
            className="text-[11px] font-bold text-blue-600 hover:underline"
          >
            Open syllabus →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {subjectRoadmap.map((s) => {
            const pct = s.subjectTarget
              ? Math.min(100, Math.round((s.mastered / s.subjectTarget) * 100))
              : 0;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200/80 bg-white p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A] truncate">
                    {s.name}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 shrink-0">
                    {s.perWeek ? `${s.perWeek}/wk` : "Done"}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full ${s.barColor} rounded-full transition-all`}
                    style={{ width: `${Math.max(pct, 3)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  {s.mastered}/{s.subjectTarget} mastered · {s.remaining} left
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Next milestones */}
      {nextChapters.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Next 3 milestones to protect your pace
          </h3>
          <div className="space-y-2">
            {nextChapters.map(({ chapter, subject, progress }) => (
              <Link
                key={chapter.id}
                href={`/syllabus?subject=${chapter.subjectId}`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 hover:border-blue-300 hover:bg-blue-50/30 transition-all"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F172A] truncate">
                    {chapter.title}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {subject?.name.replace(/\s*\(.*\)$/, "")} ·{" "}
                    {progress?.status === "pyqs_solved"
                      ? "PYQs solved — finish mastery"
                      : progress?.status === "ncert_read"
                      ? "NCERT read — start PYQs"
                      : "Not started"}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Formula note */}
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2.5 text-[11px] text-slate-500 leading-relaxed">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400" />
        <span>
          How it works: target chapters = {draftTarget}% of {totalChapters} chapters.
          Required pace = remaining chapters ÷ {weeksLeft} week
          {weeksLeft === 1 ? "" : "s"} until boards. This is a planning guide, not a
          guaranteed board result.
        </span>
      </div>
    </Card>
  );
}
