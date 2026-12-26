import { useState } from 'react';
import api from '../../api/axios';
import { useToast } from '../../components/Toast';

const QUESTIONS = [
  {
    q: 'What does an octagonal red road sign mean?',
    options: ['No parking', 'STOP completely', 'Give way', 'U-turn prohibited'],
    answer: 1,
  },
  {
    q: 'How long must you wait after getting a Learner’s Licence before taking the Permanent DL test?',
    options: ['7 days', '15 days', '30 days', '60 days'],
    answer: 2,
  },
  {
    q: 'How long is a Learner’s Licence valid in India?',
    options: ['3 months', '6 months', '1 year', '2 years'],
    answer: 1,
  },
  {
    q: 'Which side should you overtake another vehicle from on a normal road?',
    options: ['Left side', 'Right side', 'Either side', 'Emergency lane'],
    answer: 1,
  },
  {
    q: 'What should you do when approaching a zebra crossing with pedestrians waiting?',
    options: ['Honk and speed up', 'Slow down and stop to let them cross', 'Switch on hazard lights', 'Ignore it'],
    answer: 1,
  },
];

export default function PracticeTestCard({ learner, onSaved }) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const correct = QUESTIONS.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
    const score = Math.round((correct / QUESTIONS.length) * 100);
    setBusy(true);
    try {
      await api.post('/lessons/practice-test', { score });
      showToast(`Practice test saved: ${score}% (${score >= 60 ? 'Ready for LL!' : 'Keep practising'})`);
      setOpen(false);
      setAnswers({});
      onSaved?.();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save score', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-navy-900">Road Signs Practice Test</h3>
          <p className="text-xs text-slate-500">
            {learner?.practiceTestScore !== undefined
              ? `Last score: ${learner.practiceTestScore}% · ${learner.practiceTestPassed ? 'Ready for LL test' : 'Needs more practice'}`
              : 'Prepare for your online Learner’s Licence test (60% to pass).'}
          </p>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="btn-outline !px-3 !py-1.5 text-xs">
          {open ? 'Close test' : learner?.practiceTestScore !== undefined ? 'Retake test' : 'Start test'}
        </button>
      </div>

      {open && (
        <div className="space-y-4 border-t border-navy-100 pt-3">
          {QUESTIONS.map((item, idx) => (
            <div key={idx} className="space-y-1.5">
              <p className="text-sm font-semibold text-navy-900">
                {idx + 1}. {item.q}
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {item.options.map((opt, optIdx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [idx]: optIdx }))}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                      answers[idx] === optIdx
                        ? 'border-navy-700 bg-navy-700 text-white'
                        : 'border-navy-200 bg-navy-50/40 text-navy-900 hover:bg-navy-50'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={busy || Object.keys(answers).length < QUESTIONS.length}
            onClick={submit}
            className="btn w-full sm:w-auto"
          >
            {busy ? 'Scoring...' : 'Submit Practice Test'}
          </button>
        </div>
      )}
    </div>
  );
}
