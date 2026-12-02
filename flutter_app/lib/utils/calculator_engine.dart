import 'dart:math' as math;

class CalcEvaluationResult {
  final bool ok;
  final double? value;
  final String? formatted;
  final String? error;

  const CalcEvaluationResult({
    required this.ok,
    this.value,
    this.formatted,
    this.error,
  });
}

enum _TokenType { number, ident, op, lparen, rparen }

class _Token {
  final _TokenType type;
  final double? numValue;
  final String? textValue;

  const _Token._(this.type, {this.numValue, this.textValue});

  factory _Token.number(double value) => _Token._(_TokenType.number, numValue: value);
  factory _Token.ident(String value) => _Token._(_TokenType.ident, textValue: value);
  factory _Token.op(String value) => _Token._(_TokenType.op, textValue: value);
  factory _Token.lparen() => const _Token._(_TokenType.lparen);
  factory _Token.rparen() => const _Token._(_TokenType.rparen);
}

const Map<String, double> _constants = {
  'pi': math.pi,
  'e': math.e,
};

double _callFunction(String name, double x) {
  switch (name) {
    case 'sqrt':
      if (x < 0) throw const FormatException('Square root of negative number');
      return math.sqrt(x);
    case 'sin':
      return math.sin((x * math.pi) / 180.0);
    case 'cos':
      return math.cos((x * math.pi) / 180.0);
    case 'tan':
      return math.tan((x * math.pi) / 180.0);
    case 'log':
      if (x <= 0) throw const FormatException('Logarithm domain error');
      return math.log(x) / math.ln10;
    case 'ln':
      if (x <= 0) throw const FormatException('Logarithm domain error');
      return math.log(x);
    case 'abs':
      return x.abs();
    default:
      throw FormatException('Unknown identifier: $name');
  }
}

bool _hasFunction(String name) =>
    const {'sqrt', 'sin', 'cos', 'tan', 'log', 'ln', 'abs'}.contains(name);

List<_Token> _tokenize(String expr) {
  final tokens = <_Token>[];
  var i = 0;
  final clean = expr.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');

  while (i < clean.length) {
    final ch = clean[i];
    if (ch.trim().isEmpty) {
      i++;
      continue;
    }

    if (RegExp(r'[0-9.]').hasMatch(ch)) {
      var numStr = '';
      var dotCount = 0;
      while (i < clean.length && RegExp(r'[0-9.]').hasMatch(clean[i])) {
        if (clean[i] == '.') {
          dotCount++;
          if (dotCount > 1) throw const FormatException('Invalid decimal number');
        }
        numStr += clean[i];
        i++;
      }
      if (numStr == '.') throw const FormatException('Invalid number');
      final parsed = double.tryParse(numStr);
      if (parsed == null || !parsed.isFinite) throw const FormatException('Invalid number');
      tokens.add(_Token.number(parsed));
      continue;
    }

    if (RegExp(r'[a-zA-Z]').hasMatch(ch)) {
      var ident = '';
      while (i < clean.length && RegExp(r'[a-zA-Z]').hasMatch(clean[i])) {
        ident += clean[i].toLowerCase();
        i++;
      }
      tokens.add(_Token.ident(ident));
      continue;
    }

    if (ch == '(') {
      tokens.add(_Token.lparen());
      i++;
      continue;
    }
    if (ch == ')') {
      tokens.add(_Token.rparen());
      i++;
      continue;
    }
    if ('+-*/%^'.contains(ch)) {
      tokens.add(_Token.op(ch));
      i++;
      continue;
    }

    throw FormatException('Unexpected character: $ch');
  }

  return tokens;
}

CalcEvaluationResult evaluateMathExpression(String expression) {
  final trimmed = expression.trim();
  if (trimmed.isEmpty) {
    return const CalcEvaluationResult(ok: false, error: 'Empty expression');
  }

  try {
    final tokens = _tokenize(trimmed);
    if (tokens.isEmpty) {
      return const CalcEvaluationResult(ok: false, error: 'Empty expression');
    }

    var pos = 0;
    _Token? peek() => pos < tokens.length ? tokens[pos] : null;
    _Token consume() => tokens[pos++];

    late double Function() parseExpression;
    late double Function() parseTerm;
    late double Function() parsePower;
    late double Function() parseUnary;
    late double Function() parsePrimary;

    parseExpression = () {
      var left = parseTerm();
      while (true) {
        final t = peek();
        if (t != null && t.type == _TokenType.op && (t.textValue == '+' || t.textValue == '-')) {
          consume();
          final right = parseTerm();
          left = t.textValue == '+' ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    parseTerm = () {
      var left = parsePower();
      while (true) {
        final t = peek();
        if (t != null &&
            t.type == _TokenType.op &&
            (t.textValue == '*' || t.textValue == '/' || t.textValue == '%')) {
          consume();
          final right = parsePower();
          if (t.textValue == '*') {
            left *= right;
          } else if (t.textValue == '/') {
            if (right == 0) throw const FormatException('Division by zero');
            left /= right;
          } else {
            if (right == 0) throw const FormatException('Modulo by zero');
            left %= right;
          }
        } else {
          break;
        }
      }
      return left;
    };

    parsePower = () {
      final base = parseUnary();
      final t = peek();
      if (t != null && t.type == _TokenType.op && t.textValue == '^') {
        consume();
        final exponent = parsePower();
        return math.pow(base, exponent).toDouble();
      }
      return base;
    };

    parseUnary = () {
      final t = peek();
      if (t != null && t.type == _TokenType.op && (t.textValue == '+' || t.textValue == '-')) {
        consume();
        final val = parseUnary();
        return t.textValue == '-' ? -val : val;
      }
      return parsePrimary();
    };

    parsePrimary = () {
      final t = peek();
      if (t == null) throw const FormatException('Unexpected end of expression');

      if (t.type == _TokenType.number) {
        consume();
        return t.numValue!;
      }

      if (t.type == _TokenType.ident) {
        consume();
        final ident = t.textValue!;
        if (_constants.containsKey(ident)) {
          return _constants[ident]!;
        }
        if (_hasFunction(ident)) {
          final next = peek();
          if (next != null && next.type == _TokenType.lparen) {
            consume();
            final arg = parseExpression();
            final close = peek();
            if (close == null || close.type != _TokenType.rparen) {
              throw const FormatException('Missing closing parenthesis');
            }
            consume();
            return _callFunction(ident, arg);
          }
          final arg = parseUnary();
          return _callFunction(ident, arg);
        }
        throw FormatException('Unknown identifier: $ident');
      }

      if (t.type == _TokenType.lparen) {
        consume();
        final inner = parseExpression();
        final close = peek();
        if (close == null || close.type != _TokenType.rparen) {
          throw const FormatException('Missing closing parenthesis');
        }
        consume();
        return inner;
      }

      throw const FormatException('Syntax error');
    };

    final result = parseExpression();
    if (pos < tokens.length) {
      throw const FormatException('Unexpected trailing input');
    }
    if (!result.isFinite) {
      throw const FormatException('Result is undefined');
    }

    final double rounded =
        result.abs() < 1e-12 ? 0.0 : double.parse(result.toStringAsPrecision(12));

    String formatted;
    if (rounded == rounded.truncateToDouble() && rounded.abs() < 1e15) {
      formatted = rounded.toInt().toString();
    } else {
      formatted = double.parse(rounded.toStringAsFixed(10)).toString();
      if (formatted.endsWith('.0')) {
        formatted = formatted.substring(0, formatted.length - 2);
      }
    }

    return CalcEvaluationResult(ok: true, value: rounded, formatted: formatted);
  } on FormatException catch (e) {
    return CalcEvaluationResult(ok: false, error: e.message);
  } catch (e) {
    return CalcEvaluationResult(ok: false, error: e.toString());
  }
}
