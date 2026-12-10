"use client";

import { BookOpen, CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/shell/Dialog";
import { useApp } from "@/components/shell/AppContext";
import { supabase } from "@/lib/supabase";
import type { TrainingModule } from "@/lib/types";

type Lesson = { id: number; sort: number; title: string; body: string };
type Question = { id: number; sort: number; prompt: string; choices: string[] };
type Grade = { passed: boolean; score: number; correct: number; total: number };

export function CoursePlayer({ module, onClose, onDone }: { module: TrainingModule; onClose: () => void; onDone: (msg: string) => void }) {
  const app = useApp();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [grade, setGrade] = useState<Grade | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      supabase.from("course_lessons").select("id, sort, title, body").eq("module_id", module.id).order("sort"),
      supabase.from("v_course_questions").select("id, sort, prompt, choices").eq("module_id", module.id).order("sort"),
    ]).then(([l, q]) => {
      if (!live) return;
      if (l.error || q.error) app.toast("error", l.error?.message || q.error?.message || "Could not open the course");
      const loaded = (l.data ?? []) as Lesson[];
      setLessons(loaded.length ? loaded : [{ id: 0, sort: 1, title: module.title, body: module.description || "Read this module, then confirm you have finished it." }]);
      setQuestions((q.data ?? []) as Question[]);
      setReady(true);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module.id]);

  const quizAt = lessons.length;
  const onQuiz = step >= quizAt;
  const question = questions[step - quizAt];

  async function submit(acknowledge: boolean) {
    setBusy(true);
    const payload = questions.map((q) => ({ question_id: q.id, choice: answers[q.id] ?? -1 }));
    const { data, error } = await supabase.rpc("grade_online_course", { p_module_id: module.id, p_answers: payload, p_acknowledge: acknowledge });
    setBusy(false);
    if (error) return app.toast("error", error.message);
    setGrade(data as Grade);
  }

  function close() {
    if (grade?.passed) onDone(`${module.code} is finished. Score ${grade.score}%.`);
    else if (grade) onDone(`${module.code} saved at ${grade.score}%. 80% is required to finish it.`);
    else onClose();
  }

  const missing = questions.some((q) => answers[q.id] == null);

  return (
    <Dialog
      title={`Online course - ${module.code}`}
      icon={<BookOpen size={15} />}
      onClose={close}
      width={680}
      footer={
        grade ? (
          <button className="btn btn-primary" onClick={close}>Close</button>
        ) : !onQuiz ? (
          <>
            <span className="mr-auto text-[12px] text-steel-500">Lesson {step + 1} of {lessons.length}</span>
            <button className="btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</button>
            <button className="btn btn-primary" disabled={!ready} onClick={() => setStep((s) => s + 1)}>{step === lessons.length - 1 ? (questions.length ? "Start quiz" : "Finish") : "Next lesson"}</button>
          </>
        ) : questions.length === 0 ? (
          <>
            <button className="btn" onClick={() => setStep(quizAt - 1)}>Back</button>
            <button className="btn btn-primary" disabled={busy} onClick={() => submit(true)}>{busy ? "Saving..." : "I have finished this course"}</button>
          </>
        ) : question ? (
          <>
            <span className="mr-auto text-[12px] text-steel-500">Question {step - quizAt + 1} of {questions.length}</span>
            <button className="btn" onClick={() => setStep((s) => s - 1)}>Back</button>
            {step < quizAt + questions.length - 1 ? (
              <button className="btn btn-primary" disabled={answers[question.id] == null} onClick={() => setStep((s) => s + 1)}>Next</button>
            ) : (
              <button className="btn btn-primary" disabled={busy || missing} onClick={() => submit(false)}>{busy ? "Scoring..." : "Submit quiz"}</button>
            )}
          </>
        ) : null
      }
    >
      {!ready && <div className="text-[12.5px] text-steel-500">Opening the course...</div>}
      {ready && grade && (
        <div className="flex items-start gap-3">
          {grade.passed ? <CheckCircle2 className="text-emerald-600" /> : <XCircle className="text-ac-red" />}
          <div>
            <div className="text-[15px] font-semibold">{grade.passed ? "You passed" : "Not passed yet"}</div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-steel-600">
              Score {grade.score}%{grade.total ? ` (${grade.correct} of ${grade.total})` : ""}. {grade.passed ? "This module is marked finished on your dashboard." : "80% is required. Review the lessons and try the quiz again."}
            </p>
            {!grade.passed && <button className="btn mt-3" onClick={() => { setGrade(null); setStep(0); setAnswers({}); }}>Review the course</button>}
          </div>
        </div>
      )}
      {ready && !grade && !onQuiz && (
        <div>
          <div className="text-[10.5px] font-semibold tracking-wider text-steel-500 uppercase">{module.title}</div>
          <div className="mt-1 text-[15px] font-semibold">{lessons[step].title}</div>
          <div className="mt-3 text-[13px] leading-relaxed whitespace-pre-wrap text-steel-700">{lessons[step].body}</div>
        </div>
      )}
      {ready && !grade && onQuiz && questions.length === 0 && (
        <p className="text-[13px] leading-relaxed text-steel-700">There is no quiz on this course. Confirm that you have read it and it will show as finished on your dashboard.</p>
      )}
      {ready && !grade && question && (
        <div>
          <div className="text-[14px] font-semibold leading-snug">{question.prompt}</div>
          <div className="mt-3 space-y-2">
            {question.choices.map((choice, i) => (
              <label key={i} className={"flex cursor-pointer items-start gap-2 rounded-[3px] border px-3 py-2 text-[13px] " + (answers[question.id] === i ? "border-ac-red bg-ac-red-50" : "border-steel-200 hover:bg-steel-50")}>
                <input type="radio" className="mt-0.5 accent-ac-red" name={`q-${question.id}`} checked={answers[question.id] === i} onChange={() => setAnswers((a) => ({ ...a, [question.id]: i }))} />
                <span>{choice}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </Dialog>
  );
}
