"use client";

import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  FiAward,
  FiCheckCircle,
  FiHelpCircle,
  FiRefreshCw,
  FiShuffle,
  FiXCircle
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { SITE_URL } from "../../lib/site";
import { fetchOfflineJSON } from "../../lib/offlineData";
import { loadJSON, saveJSON } from "../../lib/storage";
import { toBanglaDigits } from "../../lib/i18n-utils";

type QuestionCategory = "ramadan" | "quran" | "seerah" | "pillars" | "history";

type Question = {
  id: number;
  category?: QuestionCategory;
  question: string;
  question_bn: string;
  options: string[];
  options_bn: string[];
  correctIndex: number;
  explanation: string;
  explanation_bn: string;
};

const SEEN_IDS_KEY = "rramadhan_quiz_seen_ids_v1";
const BEST_SCORE_KEY = "rramadhan_quiz_best_v1";

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleQuestionOptions(q: Question): Question {
  const indices = [0, 1, 2, 3];
  const shuffledIndices = fisherYatesShuffle(indices);
  return {
    ...q,
    options: shuffledIndices.map((i) => q.options[i]),
    options_bn: shuffledIndices.map((i) => q.options_bn[i]),
    correctIndex: shuffledIndices.indexOf(q.correctIndex)
  };
}

export default function QuizPage() {
  const { lang } = useLang();
  const [bank, setBank] = useState<Question[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<"all" | QuestionCategory>("all");
  const [roundSize, setRoundSize] = useState<5 | 10 | 15 | 20>(10);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);

  const buildRandomRound = useCallback(
    (sourceBank: Question[], cat: "all" | QuestionCategory, size: number) => {
      const pool =
        cat === "all" ? sourceBank : sourceBank.filter((item) => item.category === cat);
      if (pool.length === 0) return [];

      const seenIds = new Set(loadJSON<number[]>(SEEN_IDS_KEY) ?? []);
      const unseen = pool.filter((item) => !seenIds.has(item.id));
      const seen = pool.filter((item) => seenIds.has(item.id));

      let picked = fisherYatesShuffle(unseen).slice(0, size);
      if (picked.length < size) {
        const remainingNeeded = size - picked.length;
        const extra = fisherYatesShuffle(seen).slice(0, remainingNeeded);
        picked = [...picked, ...extra];
      }

      // Mark picked IDs as seen (reset seen pool once all bank items have been seen)
      const nextSeen = new Set(seenIds);
      picked.forEach((item) => nextSeen.add(item.id));
      if (nextSeen.size >= sourceBank.length) {
        saveJSON(
          SEEN_IDS_KEY,
          picked.map((item) => item.id)
        );
      } else {
        saveJSON(SEEN_IDS_KEY, Array.from(nextSeen));
      }

      return picked.map(shuffleQuestionOptions);
    },
    []
  );

  useEffect(() => {
    setBestScore(loadJSON<number>(BEST_SCORE_KEY) ?? 0);
    fetchOfflineJSON<Question[]>("islamic-quiz-bank-v3", "/data/quiz.json")
      .then((data) => {
        setBank(data);
        setQuestions(buildRandomRound(data, "all", 10));
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [buildRandomRound]);

  const startNewRound = (nextCat = category, nextSize = roundSize) => {
    setCategory(nextCat);
    setRoundSize(nextSize);
    setQuestions(buildRandomRound(bank, nextCat, nextSize));
    setCurrentIndex(0);
    setScore(0);
    setShowResult(false);
    setSelectedOption(null);
    setIsAnswered(false);
  };

  const handleOptionClick = (index: number) => {
    if (isAnswered || !questions[currentIndex]) return;

    setSelectedOption(index);
    setIsAnswered(true);

    if (index === questions[currentIndex].correctIndex) {
      const nextScore = score + 1;
      setScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        saveJSON(BEST_SCORE_KEY, nextScore);
      }
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.7 }
      });
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setShowResult(true);
      if (score >= Math.ceil(questions.length * 0.8)) {
        confetti({
          particleCount: 140,
          spread: 100,
          origin: { y: 0.6 }
        });
      }
    }
  };

  const categoryLabels: Record<"all" | QuestionCategory, string> = {
    all: lang === "bn" ? "সব বিষয়" : "All Topics",
    ramadan: lang === "bn" ? "রমাদান" : "Ramadan",
    quran: lang === "bn" ? "কুরআন" : "Quran",
    seerah: lang === "bn" ? "নবী ও সীরাত" : "Prophets & Seerah",
    pillars: lang === "bn" ? "ইসলাম ও ফিকহ" : "Pillars & Fiqh",
    history: lang === "bn" ? "ইতিহাস" : "History"
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: "Islamic General Knowledge Quiz",
    description: "Test your knowledge of Islam, Quran, and Sunnah.",
    educationLevel: "Beginner",
    assesses: "Islamic Knowledge",
    url: `${SITE_URL}/quiz`
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-gold border-t-transparent" />
      </main>
    );
  }

  const currentQuestion = questions[currentIndex];
  const accuracy = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringOffset = ringCircumference * (1 - accuracy / 100);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.28em] text-brand-gold/85">
            <FiShuffle className="h-3.5 w-3.5" />
            {lang === "bn"
              ? `${toBanglaDigits(bank.length)}+ প্রশ্নের র‍্যান্ডম কুইজ`
              : `${bank.length}-Question Randomized Bank`}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            {lang === "bn" ? "ইসলামিক কুইজ" : "Islamic Quiz"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/25 bg-brand-gold/10 px-3.5 py-1.5 text-xs font-semibold text-brand-sand">
            <FiAward className="h-3.5 w-3.5 text-brand-gold" />
            {lang === "bn" ? "সর্বোচ্চ স্কোর:" : "Best:"}{" "}
            {lang === "bn" ? toBanglaDigits(bestScore) : bestScore}
          </span>
          <button
            type="button"
            onClick={() => startNewRound()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-white"
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "নতুন সেট" : "New Set"}</span>
          </button>
        </div>
      </header>

      {/* Topic & Round Length Controls */}
      <section className="flex flex-col gap-3 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "ramadan", "quran", "seerah", "pillars", "history"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => startNewRound(cat, roundSize)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === cat
                  ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                  : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-white"
              }`}
            >
              {categoryLabels[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
          <span className="text-slate-400">
            {lang === "bn" ? "প্রতি রাউন্ডে প্রশ্ন সংখ্যা:" : "Questions per round:"}
          </span>
          <div className="flex gap-1.5">
            {([5, 10, 15, 20] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => startNewRound(category, size)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  roundSize === size
                    ? "border-brand-teal bg-brand-teal text-brand-deep"
                    : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
                }`}
              >
                {lang === "bn" ? toBanglaDigits(size) : size}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Quiz Card */}
      <section className="w-full rounded-3xl border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/85 to-brand-deep p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        {showResult ? (
          <div className="flex flex-col items-center gap-6 py-4 text-center">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="6"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#FCD34D"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-display text-3xl font-bold text-white">
                  {lang === "bn" ? toBanglaDigits(accuracy) : accuracy}%
                </span>
              </div>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold text-white">
                {lang === "bn" ? "কুইজ সম্পন্ন!" : "Quiz Completed!"}
              </h2>
              <p className="mt-2 text-lg font-semibold text-brand-teal">
                {lang === "bn"
                  ? `আপনার স্কোর: ${toBanglaDigits(score)} / ${toBanglaDigits(questions.length)}`
                  : `Score: ${score} / ${questions.length}`}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {score === questions.length
                  ? lang === "bn"
                    ? "মাশাআল্লাহ! শতভাগ সঠিক উত্তর দিয়েছেন!"
                    : "MashaAllah! A perfect score!"
                  : accuracy >= 70
                    ? lang === "bn"
                      ? "দারুণ করেছেন! আরও নতুন প্রশ্ন চেষ্টা করুন।"
                      : "Great job! Try another random set."
                    : lang === "bn"
                      ? "ভালো চেষ্টা! নতুন সেট খেলে জ্ঞান বাড়ান।"
                      : "Keep learning! Play a new random set."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => startNewRound()}
              className="btn-gold inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-xs font-bold uppercase tracking-[0.2em] transition hover:scale-105 active:scale-95"
            >
              <FiShuffle className="h-4 w-4" />
              <span>{lang === "bn" ? "নতুন র‍্যান্ডম কুইজ খেলুন" : "Play New Random Set"}</span>
            </button>
          </div>
        ) : currentQuestion ? (
          <div className="flex flex-col gap-6">
            {/* Progress Header */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">
                  {lang === "bn"
                    ? `প্রশ্ন ${toBanglaDigits(currentIndex + 1)} / ${toBanglaDigits(questions.length)}`
                    : `Question ${currentIndex + 1} of ${questions.length}`}
                </span>
                <div className="flex items-center gap-2">
                  {currentQuestion.category && (
                    <span className="rounded-full border border-brand-gold/25 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-sand">
                      {categoryLabels[currentQuestion.category]}
                    </span>
                  )}
                  <span className="rounded-full border border-brand-teal/30 bg-brand-teal/15 px-2.5 py-0.5 text-[11px] font-bold text-brand-teal">
                    {lang === "bn" ? `স্কোর: ${toBanglaDigits(score)}` : `Score: ${score}`}
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all duration-300"
                  style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question */}
            <h2 className="font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
              {lang === "bn" ? currentQuestion.question_bn : currentQuestion.question}
            </h2>

            {/* Options */}
            <div className="grid gap-3">
              {(lang === "bn" ? currentQuestion.options_bn : currentQuestion.options).map(
                (option, idx) => {
                  const letter = ["A", "B", "C", "D"][idx];
                  let buttonStyle =
                    "border-white/10 bg-white/[0.03] text-slate-100 hover:border-brand-gold/40 hover:bg-white/[0.07]";

                  if (isAnswered) {
                    if (idx === currentQuestion.correctIndex) {
                      buttonStyle =
                        "border-brand-teal bg-brand-teal/20 text-white shadow-[0_0_20px_rgba(102,195,177,0.18)]";
                    } else if (idx === selectedOption) {
                      buttonStyle = "border-red-500/70 bg-red-500/15 text-red-200";
                    } else {
                      buttonStyle = "border-white/5 bg-white/[0.02] opacity-50";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleOptionClick(idx)}
                      disabled={isAnswered}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left text-sm font-medium transition-all sm:text-base ${buttonStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                            isAnswered && idx === currentQuestion.correctIndex
                              ? "border-brand-teal bg-brand-teal text-brand-deep"
                              : isAnswered && idx === selectedOption
                                ? "border-red-400 bg-red-500/30 text-red-200"
                                : "border-white/15 bg-brand-deep/75 text-brand-sand"
                          }`}
                        >
                          {letter}
                        </span>
                        <span>{option}</span>
                      </div>

                      {isAnswered && idx === currentQuestion.correctIndex && (
                        <FiCheckCircle className="h-5 w-5 shrink-0 text-brand-teal" />
                      )}
                      {isAnswered &&
                        idx === selectedOption &&
                        idx !== currentQuestion.correctIndex && (
                          <FiXCircle className="h-5 w-5 shrink-0 text-red-400" />
                        )}
                    </button>
                  );
                }
              )}
            </div>

            {/* Explanation + Next */}
            {isAnswered && (
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border border-brand-gold/25 bg-brand-gold/10 p-4 text-sm text-brand-sand">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-gold">
                    <FiHelpCircle className="h-3.5 w-3.5" />
                    {lang === "bn" ? "ব্যাখ্যা" : "Explanation"}
                  </p>
                  <p className="leading-relaxed text-slate-200">
                    {lang === "bn" ? currentQuestion.explanation_bn : currentQuestion.explanation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={nextQuestion}
                  className="btn-gold w-full rounded-2xl py-3.5 text-xs font-bold uppercase tracking-[0.2em] transition hover:scale-[1.01] active:scale-95"
                >
                  {currentIndex === questions.length - 1
                    ? lang === "bn"
                      ? "ফলাফল দেখুন"
                      : "See Final Result"
                    : lang === "bn"
                      ? "পরবর্তী প্রশ্ন"
                      : "Next Question"}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">
            {lang === "bn" ? "কুইজ লোড করা যায়নি।" : "Could not load quiz questions."}
          </p>
        )}
      </section>
    </main>
  );
}
