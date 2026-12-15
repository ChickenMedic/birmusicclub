import { useEffect, useState } from "react";
import {
  QUIZ_LIMITS,
  type CustomQuestion,
} from "../../amplify/quiz/types";
import { loadAdminKey, useAdmin } from "../App.tsx";
import { adminQuestions, errorText } from "./api";

// One space on the page. Always four answer boxes; the ones left empty are not saved.
type Draft = { prompt: string; options: string[]; answer: number; fact: string };

const BLANK_SPACES = 5;
const blank = (): Draft => ({
  prompt: "",
  options: ["", "", "", ""],
  answer: 0,
  fact: "",
});
const isBlank = (d: Draft) =>
  !d.prompt.trim() && !d.fact.trim() && d.options.every((o) => !o.trim());

const toDraft = (q: CustomQuestion): Draft => ({
  prompt: q.prompt,
  options: [...q.options, "", "", "", ""].slice(0, 4),
  answer: q.answer,
  fact: q.fact ?? "",
});

// Saved questions first, then enough empty spaces to always have a few free.
function withSpaces(questions: CustomQuestion[]): Draft[] {
  const drafts = questions.map(toDraft);
  const spare = Math.max(1, BLANK_SPACES - drafts.length);
  return [...drafts, ...Array.from({ length: spare }, blank)];
}

// Empty spaces are skipped. Throws when a space is half filled in a way that cannot be saved.
function toQuestions(drafts: Draft[]): CustomQuestion[] {
  return drafts.flatMap((d, i) => {
    if (isBlank(d)) return [];
    const where = `Question ${i + 1}`;
    const kept = d.options
      .map((text, index) => ({ text: text.trim(), index }))
      .filter((o) => o.text);
    if (!d.prompt.trim()) throw new Error(`${where}: the question is empty.`);
    if (kept.length < 2) throw new Error(`${where}: write at least two answers.`);
    if (!d.options[d.answer]?.trim())
      throw new Error(`${where}: the answer ticked as right is empty.`);
    if (new Set(kept.map((o) => o.text.toLowerCase())).size < kept.length)
      throw new Error(`${where}: the same answer is there twice.`);
    const fact = d.fact.trim();
    return [
      {
        prompt: d.prompt.trim(),
        options: kept.map((o) => o.text),
        answer: kept.findIndex((o) => o.index === d.answer),
        ...(fact ? { fact } : {}),
      },
    ];
  });
}

export default function Admin() {
  const [admin, toggleAdmin] = useAdmin();
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    const key = loadAdminKey();
    setError(null);
    if (!admin || !key) {
      setDrafts(null);
      return;
    }
    adminQuestions(key)
      .then((questions) => setDrafts(withSpaces(questions)))
      .catch((err: unknown) => setError(errorText(err)));
  }, [admin]);

  function change(index: number, patch: Partial<Draft>) {
    setSaved(null);
    setDrafts((current) =>
      (current ?? []).map((d, i) => (i === index ? { ...d, ...patch } : d)),
    );
  }

  async function save() {
    if (!drafts) return;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const questions = await adminQuestions(
        loadAdminKey() ?? "",
        toQuestions(drafts),
      );
      setDrafts(withSpaces(questions));
      setSaved(
        `Saved. ${questions.length} of your own question${questions.length === 1 ? " is" : "s are"} ready for the next game.`,
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!admin || !drafts) {
    return (
      <section className="card">
        <h2>Your own questions</h2>
        <p className="lede">
          {admin
            ? error
              ? "The questions could not be loaded."
              : "Loading…"
            : "This page needs the admin key, the same one as the Admin link on the main page."}
        </p>
        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        {(!admin || error) && (
          <button type="button" onClick={toggleAdmin}>
            {admin ? "Forget this key" : "Enter the admin key"}
          </button>
        )}
      </section>
    );
  }

  const filled = drafts.filter((d) => !isBlank(d)).length;
  return (
    <>
      <section className="card">
        <h2>Your own questions</h2>
        <p className="lede">
          Each space below is one question. Write two to four answers and tick
          the right one. Empty spaces are ignored, and nothing is kept until you
          press Save.
        </p>
        <p className="hint">
          They show up in a game as the “BIR special” round. Choose how many to
          use when you set up a game.
        </p>
      </section>

      {drafts.map((draft, i) => (
        <section className="card qz-draft" key={i}>
          <div className="card-head">
            <h3>Question {i + 1}</h3>
            {!isBlank(draft) && (
              <button
                type="button"
                className="link"
                onClick={() => change(i, blank())}
              >
                Clear
              </button>
            )}
          </div>
          <label>
            Question
            <input
              value={draft.prompt}
              maxLength={QUIZ_LIMITS.prompt}
              onChange={(e) => change(i, { prompt: e.target.value })}
            />
          </label>
          <fieldset>
            <legend>Answers (tick the right one)</legend>
            {draft.options.map((option, o) => (
              <div className="qz-answer" key={o}>
                <input
                  type="radio"
                  name={`right-${i}`}
                  aria-label={`Answer ${o + 1} is the right one`}
                  checked={draft.answer === o}
                  onChange={() => change(i, { answer: o })}
                />
                <input
                  value={option}
                  maxLength={QUIZ_LIMITS.option}
                  aria-label={`Answer ${o + 1}`}
                  placeholder={o < 2 ? `Answer ${o + 1}` : `Answer ${o + 1} (optional)`}
                  onChange={(e) =>
                    change(i, {
                      options: draft.options.map((text, k) =>
                        k === o ? e.target.value : text,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </fieldset>
          <label>
            Fun fact to show with the answer (optional)
            <input
              value={draft.fact}
              maxLength={QUIZ_LIMITS.fact}
              onChange={(e) => change(i, { fact: e.target.value })}
            />
          </label>
        </section>
      ))}

      <section className="card qz-save">
        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="alert success" role="status">
            {saved}
          </p>
        )}
        <div className="qz-buttons">
          <button type="button" disabled={busy} onClick={save}>
            {busy ? "Saving…" : `Save ${filled} question${filled === 1 ? "" : "s"}`}
          </button>
          <button
            type="button"
            className="ghost"
            disabled={busy || drafts.length >= QUIZ_LIMITS.customQuestions}
            onClick={() => setDrafts([...drafts, blank()])}
          >
            Add another space
          </button>
        </div>
      </section>
    </>
  );
}
