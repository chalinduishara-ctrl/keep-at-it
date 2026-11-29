export interface CalcEvaluationResult {
  ok: boolean;
  value?: number;
  formatted?: string;
  error?: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (x: number) => number> = {
  sqrt: (x) => {
    if (x < 0) throw new Error('Square root of negative number');
    return Math.sqrt(x);
  },
  sin: (x) => Math.sin((x * Math.PI) / 180),
  cos: (x) => Math.cos((x * Math.PI) / 180),
  tan: (x) => Math.tan((x * Math.PI) / 180),
  log: (x) => {
    if (x <= 0) throw new Error('Logarithm domain error');
    return Math.log10(x);
  },
  ln: (x) => {
    if (x <= 0) throw new Error('Logarithm domain error');
    return Math.log(x);
  },
  abs: (x) => Math.abs(x),
};

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');

  while (i < clean.length) {
    const ch = clean[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < clean.length && /[0-9.]/.test(clean[i])) {
        if (clean[i] === '.') {
          dotCount++;
          if (dotCount > 1) throw new Error('Invalid decimal number');
        }
        numStr += clean[i];
        i++;
      }
      if (numStr === '.') throw new Error('Invalid number');
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) throw new Error('Invalid number');
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < clean.length && /[a-zA-Z]/.test(clean[i])) {
        ident += clean[i].toLowerCase();
        i++;
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if ('+-*/%^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  return tokens;
}

/**
 * Safe recursive-descent mathematical expression evaluator (no eval or Function).
 */
export function evaluateMathExpression(expression: string): CalcEvaluationResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, error: 'Empty expression' };
  }

  try {
    const tokens = tokenize(trimmed);
    if (tokens.length === 0) {
      return { ok: false, error: 'Empty expression' };
    }

    let pos = 0;
    const peek = (): Token | undefined => tokens[pos];
    const consume = (): Token => tokens[pos++];

    function parseExpression(): number {
      let left = parseTerm();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
          consume();
          const right = parseTerm();
          left = t.value === '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    }

    function parseTerm(): number {
      let left = parsePower();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
          consume();
          const right = parsePower();
          if (t.value === '*') {
            left *= right;
          } else if (t.value === '/') {
            if (right === 0) throw new Error('Division by zero');
            left /= right;
          } else {
            if (right === 0) throw new Error('Modulo by zero');
            left %= right;
          }
        } else {
          break;
        }
      }
      return left;
    }

    function parsePower(): number {
      const base = parseUnary();
      const t = peek();
      if (t?.type === 'op' && t.value === '^') {
        consume();
        const exponent = parsePower();
        return Math.pow(base, exponent);
      }
      return base;
    }

    function parseUnary(): number {
      const t = peek();
      if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const val = parseUnary();
        return t.value === '-' ? -val : val;
      }
      return parsePrimary();
    }

    function parsePrimary(): number {
      const t = peek();
      if (!t) throw new Error('Unexpected end of expression');

      if (t.type === 'number') {
        consume();
        return t.value;
      }

      if (t.type === 'ident') {
        consume();
        if (t.value in CONSTANTS) {
          return CONSTANTS[t.value];
        }
        if (t.value in FUNCTIONS) {
          const next = peek();
          if (next?.type === 'lparen') {
            consume();
            const arg = parseExpression();
            const close = peek();
            if (close?.type !== 'rparen') throw new Error('Missing closing parenthesis');
            consume();
            return FUNCTIONS[t.value](arg);
          }
          const arg = parseUnary();
          return FUNCTIONS[t.value](arg);
        }
        throw new Error(`Unknown identifier: ${t.value}`);
      }

      if (t.type === 'lparen') {
        consume();
        const inner = parseExpression();
        const close = peek();
        if (close?.type !== 'rparen') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return inner;
      }

      throw new Error('Syntax error');
    }

    const result = parseExpression();
    if (pos < tokens.length) {
      throw new Error('Unexpected trailing input');
    }
    if (!Number.isFinite(result)) {
      throw new Error('Result is undefined');
    }

    const rounded = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    const formatted = Number.isInteger(rounded)
      ? rounded.toString()
      : parseFloat(rounded.toFixed(10)).toString();

    return { ok: true, value: rounded, formatted };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}
