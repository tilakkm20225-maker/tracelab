import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Bot,
  AlertCircle,
} from 'lucide-react';
import { LESSONS, type Lesson } from '../data/lessons';
import type { LessonProgress } from '../types';

interface LearningLabViewProps {
  progress: Record<string, LessonProgress>;
  onSaveProgress: (lessonId: string, completed: boolean, quizScore: number) => Promise<void>;
  onAskAssistant: (prompt: string) => void;
}

const LAB_BANNER = '/src/assets/images/tracelab_lab_banner_1798021304730.jpg';

export function LearningLabView({
  progress,
  onSaveProgress,
  onAskAssistant,
}: LearningLabViewProps) {
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLesson: Lesson | undefined = LESSONS.find((l) => l.id === activeLessonId);
  const completedCount = LESSONS.filter((l) => progress[l.id]?.completed).length;

  const openLesson = (id: string) => {
    setActiveLessonId(id);
    setAnswers({});
    setSubmittedScore(null);
    setError(null);
  };

  const handleSubmitQuiz = async () => {
    if (!activeLesson) return;
    const total = activeLesson.quiz.length;
    const unanswered = activeLesson.quiz.some((q) => answers[q.id] === undefined);
    if (unanswered) {
      setError('Answer all questions before submitting your knowledge check.');
      return;
    }

    setError(null);
    const correct = activeLesson.quiz.filter((q) => answers[q.id] === q.correctIndex).length;
    const pct = Math.round((correct / total) * 100);
    setSubmittedScore(pct);
    const prevBest = progress[activeLesson.id]?.quizScore ?? 0;
    const passed = pct >= 60 || Boolean(progress[activeLesson.id]?.completed);

    setSaving(true);
    try {
      await onSaveProgress(activeLesson.id, passed, Math.max(prevBest, pct));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save progress.');
    } finally {
      setSaving(false);
    }
  };

  if (activeLesson) {
    const rec = progress[activeLesson.id];
    const currentIndex = LESSONS.findIndex((l) => l.id === activeLesson.id);
    const nextLesson = LESSONS[currentIndex + 1];

    return (
      <div className="space-y-6 view-enter max-w-4xl">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Learning Lab
          </button>
          <button
            type="button"
            onClick={() =>
              onAskAssistant(
                `I am studying the TraceLab lesson "${activeLesson.title}". Explain a practical real-world example of defending against this weakness and suggest a safe exercise I can try in the lab.`,
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            Ask AI Tutor
          </button>
        </div>

        <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 sm:p-8 space-y-8">
          <div className="border-b border-slate-800 pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-2">
              <span>{activeLesson.number}. {activeLesson.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLesson.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLesson.duration}</span>
              {rec?.completed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed ({rec.quizScore}%)
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl font-semibold text-slate-50 tracking-tight">
              {activeLesson.title}
            </h1>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">{activeLesson.summary}</p>

            <div className="mt-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-300">Learning Objectives</p>
              <ul className="space-y-1 text-xs text-slate-400 list-disc pl-5">
                {activeLesson.objectives.map((obj) => (
                  <li key={obj}>{obj}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-7">
            {activeLesson.sections.map((section) => (
              <div key={section.heading} className="space-y-3">
                <h2 className="text-lg font-semibold text-slate-100">{section.heading}</h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">{section.body}</p>
                {section.code && (
                  <div className="bg-[#090D16] border border-slate-800 rounded-lg overflow-hidden">
                    {section.codeLabel && (
                      <div className="px-4 py-2 border-b border-slate-800 text-[11px] text-slate-400 font-mono">
                        {section.codeLabel}
                      </div>
                    )}
                    <pre className="p-4 text-xs font-mono text-cyan-200/90 overflow-x-auto leading-relaxed">
                      {section.code}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Interactive Knowledge Check */}
          <div className="border-t border-slate-800 pt-7 space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Knowledge Check</h2>
              <p className="text-xs text-slate-400 mt-1">
                Score 60% or higher to mark this lesson complete in your profile.
              </p>
            </div>

            <div className="space-y-6">
              {activeLesson.quiz.map((q, qIdx) => {
                const chosen = answers[q.id];
                const showResult = submittedScore !== null;
                return (
                  <div key={q.id} className="space-y-2.5">
                    <p className="text-sm font-medium text-slate-100">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const isCorrect = optIdx === q.correctIndex;
                        let cls = 'bg-[#090D16] border-slate-800 text-slate-300 hover:border-slate-700';
                        if (showResult) {
                          if (isCorrect) cls = 'bg-emerald-950/30 border-emerald-700/70 text-emerald-200';
                          else if (isSelected && !isCorrect) cls = 'bg-red-950/30 border-red-800/70 text-red-200';
                        } else if (isSelected) {
                          cls = 'bg-[#141C2B] border-cyan-500 text-slate-100';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={showResult}
                            onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                            className={`w-full text-left px-4 py-2.5 text-xs rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {showResult && (
                      <p className="text-xs text-slate-400 leading-relaxed pt-1">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              {submittedScore === null ? (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  disabled={saving}
                  className="px-5 py-2.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {saving ? 'Saving Score...' : 'Submit Answers'}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <span
                    className={`text-sm font-semibold font-mono tabular-nums ${
                      submittedScore >= 60 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    Score: {submittedScore}% — {submittedScore >= 60 ? 'Lesson Complete' : 'Try Again'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAnswers({});
                      setSubmittedScore(null);
                    }}
                    className="text-xs text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Retake Quiz
                  </button>
                </div>
              )}

              {nextLesson && (
                <button
                  type="button"
                  onClick={() => openLesson(nextLesson.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Next: {nextLesson.title}
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 view-enter">
      {/* Header Banner */}
      <div className="relative rounded-xl overflow-hidden border border-slate-800/80 bg-[#0F1623]">
        <img
          src={LAB_BANNER}
          alt="Isometric dark graphite and aluminum hardware relays"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090D16] via-[#090D16]/85 to-[#090D16]/40" />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
              Interactive Learning Lab
            </h1>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              Practical defensive cybersecurity modules covering HTTP headers, phishing detection, cookie hardening, XSS prevention, access control, and VAPT reporting.
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="text-2xl font-semibold font-mono tabular-nums text-cyan-400">
              {completedCount} / {LESSONS.length}
            </div>
            <div className="text-xs text-slate-400">Lessons completed</div>
          </div>
        </div>
      </div>

      {/* Lesson Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {LESSONS.map((lesson) => {
          const rec = progress[lesson.id];
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => openLesson(lesson.id)}
              className="text-left bg-[#0F1623] border border-slate-800/80 hover:border-cyan-500/60 rounded-xl p-6 transition-colors flex flex-col justify-between gap-5 cursor-pointer group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {lesson.number}. {lesson.category}
                    <span aria-hidden="true"> · </span>
                    {lesson.duration}
                  </span>
                  {rec?.completed && (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {rec.quizScore}%
                    </span>
                  )}
                </div>
                <h2 className="text-base font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors">
                  {lesson.title}
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">{lesson.summary}</p>
              </div>
              <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-800/70">
                <span className="text-slate-500">{lesson.difficulty}</span>
                <span className="inline-flex items-center gap-1 text-cyan-400 font-medium">
                  <BookOpen className="w-3.5 h-3.5" />
                  {rec?.completed ? 'Review Lesson' : 'Start Lesson'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
