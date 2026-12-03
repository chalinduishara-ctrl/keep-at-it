import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Delete, History, Trash2 } from 'lucide-react';
import { evaluateMathExpression } from '../utils/calculator';

interface CalcHistoryItem {
  id: string;
  expression: string;
  result: string;
}

export const Calculator: React.FC = () => {
  const [expression, setExpression] = useState('');
  const [resultPreview, setResultPreview] = useState('0');
  const [lastAnswer, setLastAnswer] = useState<string>('0');
  const [errorMsg, setErrorMsg] = useState('');
  const [scientific, setScientific] = useState(true);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);
  const [copied, setCopied] = useState(false);

  const appendToken = useCallback((token: string) => {
    setErrorMsg('');
    setExpression((prev) => prev + token);
  }, []);

  const handleClear = useCallback(() => {
    setExpression('');
    setResultPreview('0');
    setErrorMsg('');
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorMsg('');
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const handleEvaluate = useCallback(() => {
    if (!expression.trim()) return;
    const evaluation = evaluateMathExpression(expression);
    if (evaluation.ok && evaluation.formatted !== undefined) {
      setResultPreview(evaluation.formatted);
      setLastAnswer(evaluation.formatted);
      setErrorMsg('');
      setHistory((prev) => [
        { id: `calc-${Date.now()}`, expression, result: evaluation.formatted! },
        ...prev.slice(0, 9),
      ]);
      setExpression(evaluation.formatted);
    } else {
      setErrorMsg(evaluation.error ?? 'Invalid expression');
    }
  }, [expression]);

  const handleCopyResult = async () => {
    try {
      await navigator.clipboard.writeText(resultPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard optional
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (/^[0-9+\-*/().%^]$/.test(e.key)) {
        e.preventDefault();
        appendToken(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEvaluate();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendToken, handleBackspace, handleClear, handleEvaluate]);

  const standardButtons = [
    { label: 'C', action: handleClear, style: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-400/30 hover:bg-rose-100 dark:hover:bg-rose-500/25' },
    { label: '(', action: () => appendToken('('), style: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700' },
    { label: ')', action: () => appendToken(')'), style: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700' },
    { label: '÷', action: () => appendToken('/'), style: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-400/30 hover:bg-sky-100 dark:hover:bg-sky-500/25' },
    { label: '7', action: () => appendToken('7') },
    { label: '8', action: () => appendToken('8') },
    { label: '9', action: () => appendToken('9') },
    { label: '×', action: () => appendToken('*'), style: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-400/30 hover:bg-sky-100 dark:hover:bg-sky-500/25' },
    { label: '4', action: () => appendToken('4') },
    { label: '5', action: () => appendToken('5') },
    { label: '6', action: () => appendToken('6') },
    { label: '−', action: () => appendToken('-'), style: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-400/30 hover:bg-sky-100 dark:hover:bg-sky-500/25' },
    { label: '1', action: () => appendToken('1') },
    { label: '2', action: () => appendToken('2') },
    { label: '3', action: () => appendToken('3') },
    { label: '+', action: () => appendToken('+'), style: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-400/30 hover:bg-sky-100 dark:hover:bg-sky-500/25' },
    { label: '0', action: () => appendToken('0') },
    { label: '.', action: () => appendToken('.') },
    { label: 'DEL', action: handleBackspace, icon: true },
    { label: '=', action: handleEvaluate, style: 'bg-sky-600 dark:bg-sky-500 dark:text-slate-950 text-white border-sky-600 dark:border-sky-500 hover:bg-sky-700 dark:hover:bg-sky-400' },
  ];

  const scientificKeys = [
    { label: 'sin', token: 'sin(' },
    { label: 'cos', token: 'cos(' },
    { label: 'tan', token: 'tan(' },
    { label: '√', token: 'sqrt(' },
    { label: 'xʸ', token: '^' },
    { label: 'log', token: 'log(' },
    { label: 'ln', token: 'ln(' },
    { label: 'π', token: 'pi' },
    { label: 'e', token: 'e' },
    { label: '|x|', token: 'abs(' },
    { label: '%', token: '%' },
    { label: 'Ans', token: lastAnswer },
  ];

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
      {/* Main Calculator Panel */}
      <div className="lg:col-span-7 glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 sm:mb-5">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">Academic Calculator</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Safe expression parser · Keyboard supported</p>
          </div>
          <button
            type="button"
            onClick={() => setScientific((s) => !s)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-400/30 text-xs font-semibold text-sky-800 dark:text-sky-300 cursor-pointer"
          >
            {scientific ? 'Hide Scientific' : 'Scientific Mode'}
          </button>
        </div>

        {/* Display Screen */}
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 border border-sky-500/20 text-white p-4 sm:p-5 mb-4 sm:mb-5 shadow-inner">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-mono font-semibold text-sky-300/90">
              DEG
            </span>
            <button
              type="button"
              onClick={() => void handleCopyResult()}
              aria-label="Copy calculator result"
              className="text-[11px] font-medium text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <div
            data-testid="calc-expression"
            className="min-h-[24px] text-sm font-mono text-slate-400 break-all text-right"
          >
            {expression || '0'}
          </div>
          <div
            data-testid="calc-result"
            className="text-3xl sm:text-4xl font-bold font-mono tabular-nums mt-1 truncate text-right"
          >
            {errorMsg ? 'Error' : resultPreview}
          </div>
          {errorMsg && <p className="text-xs text-rose-400 mt-1 text-right">{errorMsg}</p>}
        </div>

        {/* Scientific Row */}
        {scientific && (
          <div className="grid grid-cols-4 gap-2 mb-3">
            {scientificKeys.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={() => appendToken(k.token)}
                className="min-h-[40px] py-2 rounded-xl bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {k.label}
              </button>
            ))}
          </div>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
          {standardButtons.map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.action}
              aria-label={btn.label === 'DEL' ? 'Backspace' : btn.label}
              className={`h-11 sm:h-14 rounded-xl border font-mono text-base font-bold transition-colors flex items-center justify-center cursor-pointer ${
                btn.style ?? 'bg-white/90 dark:bg-slate-900/85 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {btn.icon ? <Delete className="w-4 h-4" /> : btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* History Panel */}
      <aside className="lg:col-span-5 glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 dark:border-sky-500/20">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            Calculation History
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              aria-label="Clear calculation history"
              className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div className="mt-4 space-y-2 max-h-[340px] overflow-y-auto custom-scrollbar">
          {history.length > 0 ? (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setExpression(item.result);
                  setResultPreview(item.result);
                  setErrorMsg('');
                }}
                className="w-full text-right p-3 rounded-xl bg-white/70 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-sky-500/20 transition-colors cursor-pointer"
              >
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">{item.expression}</p>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white tabular-nums">= {item.result}</p>
              </button>
            ))
          ) : (
            <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Completed calculations appear here for quick reuse.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};

