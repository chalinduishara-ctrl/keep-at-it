import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/edux_theme.dart';
import '../utils/calculator_engine.dart';
import '../utils/responsive.dart';
import '../widgets/edux_ui.dart';

class _HistoryItem {
  final String expr;
  final String res;
  const _HistoryItem(this.expr, this.res);
}

class CalculatorScreen extends StatefulWidget {
  const CalculatorScreen({super.key});

  @override
  State<CalculatorScreen> createState() => _CalculatorScreenState();
}

class _CalculatorScreenState extends State<CalculatorScreen> {
  String _expression = '';
  String _result = '0';
  String _lastAnswer = '0';
  bool _copiedResult = false;
  String _error = '';
  bool _scientific = false;
  final List<_HistoryItem> _history = [];
  final FocusNode _focusNode = FocusNode();

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  void _appendToken(String token) {
    setState(() {
      _error = '';
      if (_result != '0' && _expression.isEmpty && RegExp(r'^[+\-*/%^]').hasMatch(token)) {
        _expression = '$_result$token';
      } else {
        _expression = '$_expression$token';
      }
    });
  }

  void _handleEvaluate() {
    if (_expression.trim().isEmpty) return;
    final resolved = _expression.replaceAllMapped(
      RegExp(r'\bans\b', caseSensitive: false),
      (_) => '($_lastAnswer)',
    );
    final eval = evaluateMathExpression(resolved);
    if (eval.ok && eval.formatted != null) {
      setState(() {
        _result = eval.formatted!;
        _lastAnswer = eval.formatted!;
        _error = '';
        _copiedResult = false;
        _history.insert(0, _HistoryItem(_expression, eval.formatted!));
        if (_history.length > 15) _history.removeLast();
        _expression = '';
      });
    } else {
      setState(() => _error = eval.error ?? 'Invalid expression');
    }
  }

  void _handleClear() {
    setState(() {
      _expression = '';
      _result = '0';
      _error = '';
      _copiedResult = false;
    });
  }

  void _handleBackspace() {
    if (_expression.isEmpty) return;
    setState(() {
      _expression = _expression.substring(0, _expression.length - 1);
      _error = '';
    });
  }

  Future<void> _copyResult() async {
    await Clipboard.setData(ClipboardData(text: _result));
    if (!mounted) return;
    setState(() => _copiedResult = true);
    Future<void>.delayed(const Duration(seconds: 2), () {
      if (mounted) setState(() => _copiedResult = false);
    });
  }

  KeyEventResult _onKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    final key = event.logicalKey;
    if (key == LogicalKeyboardKey.enter || key == LogicalKeyboardKey.numpadEnter) {
      _handleEvaluate();
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.backspace) {
      _handleBackspace();
      return KeyEventResult.handled;
    }
    if (key == LogicalKeyboardKey.escape) {
      _handleClear();
      return KeyEventResult.handled;
    }
    final ch = event.character;
    if (ch == 'a' || ch == 'A') {
      _appendToken('Ans');
      return KeyEventResult.handled;
    }
    if (ch != null && RegExp(r'^[0-9+\-*/().%^]$').hasMatch(ch)) {
      _appendToken(ch);
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    const buttons = [
      ['C', '(', ')', '÷'],
      ['7', '8', '9', '×'],
      ['4', '5', '6', '−'],
      ['1', '2', '3', '+'],
      ['0', '.', 'DEL', '='],
    ];
    const sciRows = [
      ['sin(', 'cos(', 'tan(', 'sqrt('],
      ['^', 'log(', 'ln(', 'abs('],
      ['pi', 'e', 'Ans', '%'],
    ];

    return Focus(
      focusNode: _focusNode,
      autofocus: true,
      onKeyEvent: _onKeyEvent,
      child: LayoutBuilder(
        builder: (context, c) {
          final wide = c.maxWidth >= 820;
          final compact = c.maxWidth < 360;
          final screenH = MediaQuery.sizeOf(context).height;
          final panelPad = EduxResponsive.cardPadding(c.maxWidth);
          final keyGapH = compact ? 2.5 : 4.0;
          final sciKeyH = screenH < EduxResponsive.shortHeightMax ? 36.0 : 42.0;
          final keyH = screenH < EduxResponsive.shortHeightMax
              ? 44.0
              : (compact ? 48.0 : 54.0);

          final calcPanel = GlassSurface(
            borderRadius: 24,
            padding: EdgeInsets.all(panelPad),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  runSpacing: 10,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Scientific Calculator',
                          style: EduxText.display(
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                        Text(
                          'Safe expression parser for physics & math',
                          style: EduxText.body(
                            fontSize: 12,
                            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                          ),
                        ),
                      ],
                    ),
                    EduxSecondaryButton(
                      onPressed: () => setState(() => _scientific = !_scientific),
                      icon: Icons.functions_rounded,
                      label: _scientific ? 'Standard' : 'Scientific',
                      height: 40,
                    ),
                  ],
                ),
                const SizedBox(height: 16),

                // Display screen
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: isDark
                          ? const [Color(0xFF020617), Color(0xFF0A1930)]
                          : const [EduxColors.slate900, Color(0xFF0C2442)],
                    ),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: EduxColors.sky400.withOpacity(0.28)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(8),
                              color: EduxColors.sky400.withOpacity(0.16),
                              border: Border.all(
                                color: EduxColors.sky400.withOpacity(0.35),
                              ),
                            ),
                            child: Text(
                              'DEG',
                              style: EduxText.mono(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: EduxColors.sky300,
                              ),
                            ),
                          ),
                          InkWell(
                            borderRadius: BorderRadius.circular(8),
                            onTap: _copyResult,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(8),
                                color: Colors.white.withOpacity(0.08),
                                border: Border.all(
                                  color: Colors.white.withOpacity(0.14),
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    _copiedResult ? Icons.check_rounded : Icons.copy_rounded,
                                    size: 13,
                                    color: _copiedResult ? EduxColors.emerald400 : EduxColors.slate300,
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    _copiedResult ? 'Copied' : 'Copy',
                                    style: EduxText.body(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: _copiedResult ? EduxColors.emerald400 : EduxColors.slate200,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        _expression.isEmpty ? '0' : _expression,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: EduxText.mono(
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                          color: EduxColors.slate400,
                        ),
                      ),
                      const SizedBox(height: 6),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerRight,
                        child: Text(
                          _result,
                          maxLines: 1,
                          style: EduxText.mono(
                            fontSize: compact ? 30 : 36,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                      ),
                      if (_error.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          _error,
                          style: EduxText.body(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: EduxColors.rose400,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),

                if (_scientific) ...[
                  const SizedBox(height: 12),
                  for (final sRow in sciRows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Row(
                        children: sRow.map((tok) {
                          return Expanded(
                            child: Padding(
                              padding: EdgeInsets.symmetric(horizontal: keyGapH),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(11),
                                onTap: () => _appendToken(tok),
                                child: Container(
                                  height: sciKeyH,
                                  padding: const EdgeInsets.symmetric(horizontal: 3),
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(11),
                                    color: isDark
                                        ? EduxColors.indigo400.withOpacity(0.16)
                                        : const Color(0xFFEEF2FF),
                                    border: Border.all(
                                      color: isDark
                                          ? EduxColors.indigo400.withOpacity(0.32)
                                          : const Color(0xFFC7D2FE),
                                    ),
                                  ),
                                  child: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Text(
                                      tok,
                                      style: EduxText.mono(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? EduxColors.indigo400 : EduxColors.indigo600,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                ],

                const SizedBox(height: 14),

                // 4x5 Tactile Keypad
                ...buttons.map((row) {
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(
                      children: row.map((label) {
                        final isEquals = label == '=';
                        final isClear = label == 'C';
                        final isDel = label == 'DEL';
                        final isOp = const ['÷', '×', '−', '+'].contains(label);

                        final bg = isEquals
                            ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                            : isClear
                                ? (isDark
                                    ? EduxColors.rose600.withOpacity(0.24)
                                    : const Color(0xFFFFE4E6))
                                : isOp
                                    ? (isDark
                                        ? EduxColors.sky500.withOpacity(0.20)
                                        : EduxColors.sky50)
                                    : isDel
                                        ? (isDark ? EduxColors.slate900 : EduxColors.slate100)
                                        : (isDark ? EduxColors.slate800 : Colors.white);

                        final fg = isEquals
                            ? (isDark ? EduxColors.slate950 : Colors.white)
                            : isClear
                                ? (isDark ? const Color(0xFFFDA4AF) : EduxColors.rose600)
                                : isOp
                                    ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                    : (isDark ? EduxColors.slate100 : EduxColors.slate900);

                        final border = isEquals
                            ? Colors.transparent
                            : isClear
                                ? (isDark
                                    ? EduxColors.rose400.withOpacity(0.32)
                                    : const Color(0xFFFECDD3))
                                : isOp
                                    ? (isDark
                                        ? EduxColors.sky400.withOpacity(0.30)
                                        : EduxColors.sky200)
                                    : (isDark
                                        ? Colors.white.withOpacity(0.10)
                                        : EduxColors.slate200);

                        return Expanded(
                          child: Padding(
                            padding: EdgeInsets.symmetric(horizontal: keyGapH),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () {
                                HapticFeedback.selectionClick();
                                if (label == 'C') {
                                  _handleClear();
                                } else if (label == 'DEL') {
                                  _handleBackspace();
                                } else if (label == '=') {
                                  _handleEvaluate();
                                } else if (label == '×') {
                                  _appendToken('*');
                                } else if (label == '÷') {
                                  _appendToken('/');
                                } else if (label == '−') {
                                  _appendToken('-');
                                } else {
                                  _appendToken(label);
                                }
                              },
                              child: Container(
                                height: keyH,
                                padding: const EdgeInsets.symmetric(horizontal: 2),
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(14),
                                  color: bg,
                                  border: Border.all(color: border),
                                ),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    label,
                                    style: isDel
                                        ? EduxText.mono(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w800,
                                            color: fg,
                                          )
                                        : EduxText.display(
                                            fontSize: 18,
                                            fontWeight: FontWeight.w800,
                                            color: fg,
                                          ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  );
                }),
              ],
            ),
          );

          final historyPanel = GlassSurface(
            borderRadius: 24,
            padding: EdgeInsets.all(panelPad),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Calculation History',
                      style: EduxText.display(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                    if (_history.isNotEmpty)
                      TextButton(
                        onPressed: () => setState(() => _history.clear()),
                        child: const Text('Clear'),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                if (_history.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 28),
                    child: Text(
                      'Previous equation solutions will appear here.',
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 13,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                  )
                else
                  ..._history.map(
                    (h) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(14),
                        onTap: () => setState(() => _expression = h.res),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(14),
                            color: isDark
                                ? EduxColors.slate900.withOpacity(0.68)
                                : Colors.white.withOpacity(0.90),
                            border: Border.all(
                              color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                h.expr,
                                style: EduxText.mono(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '= ${h.res}',
                                style: EduxText.mono(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          );

          if (wide) {
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(flex: 7, child: calcPanel),
                const SizedBox(width: 18),
                Expanded(flex: 5, child: historyPanel),
              ],
            );
          }

          return Column(
            children: [
              calcPanel,
              const SizedBox(height: 18),
              historyPanel,
            ],
          );
        },
      ),
    );
  }
}
