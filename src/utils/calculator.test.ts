import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMathExpression } from './calculator';

test('evaluates standard arithmetic with operator precedence', () => {
  const res = evaluateMathExpression('12 + 4 * 3 - 2');
  assert.equal(res.ok, true);
  assert.equal(res.formatted, '22');
});

test('evaluates parentheses and decimal division cleanly', () => {
  const res = evaluateMathExpression('(125 + 75) / 4');
  assert.equal(res.ok, true);
  assert.equal(res.formatted, '50');
});

test('avoids floating point drift on 0.1 + 0.2', () => {
  const res = evaluateMathExpression('0.1 + 0.2');
  assert.equal(res.ok, true);
  assert.equal(res.formatted, '0.3');
});

test('supports scientific functions and constants', () => {
  const sq = evaluateMathExpression('sqrt(144) + 2^3');
  assert.equal(sq.ok, true);
  assert.equal(sq.formatted, '20');

  const trig = evaluateMathExpression('sin(30)');
  assert.equal(trig.ok, true);
  assert.equal(trig.formatted, '0.5');
});

test('rejects division by zero and malformed syntax safely', () => {
  const divZero = evaluateMathExpression('10 / 0');
  assert.equal(divZero.ok, false);
  assert.match(divZero.error ?? '', /Division by zero/);

  const badSyntax = evaluateMathExpression('5 ++ * 2');
  assert.equal(badSyntax.ok, false);
});
