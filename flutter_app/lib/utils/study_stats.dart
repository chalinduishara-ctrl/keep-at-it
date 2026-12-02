import '../models/edux_models.dart';

class FormattedTimer {
  final String minutes;
  final String seconds;
  const FormattedTimer(this.minutes, this.seconds);
}

FormattedTimer formatTimerSeconds(int totalSeconds) {
  final safe = totalSeconds < 0 ? 0 : totalSeconds;
  final m = safe ~/ 60;
  final s = safe % 60;
  return FormattedTimer(
    m.toString().padLeft(2, '0'),
    s.toString().padLeft(2, '0'),
  );
}

String formatStudyHours(int totalMinutes) {
  final safe = totalMinutes < 0 ? 0 : totalMinutes;
  if (safe < 60) return '${safe}m';
  final hrs = safe ~/ 60;
  final mins = safe % 60;
  return mins > 0 ? '${hrs}h ${mins}m' : '${hrs}h';
}

class TaskSummary {
  final int total;
  final int completed;
  final int pending;
  final int completionRate;

  const TaskSummary({
    required this.total,
    required this.completed,
    required this.pending,
    required this.completionRate,
  });
}

TaskSummary calculateTaskSummary(List<StudyTask> tasks) {
  final total = tasks.length;
  final completed = tasks.where((t) => t.completed).length;
  final pending = total - completed;
  final completionRate = total == 0 ? 0 : ((completed / total) * 100).round();
  return TaskSummary(
    total: total,
    completed: completed,
    pending: pending,
    completionRate: completionRate,
  );
}

class LeaderboardEntry {
  final String uid;
  final String displayName;
  final String stream;
  final int totalStudyMinutes;
  final bool isCurrentUser;
  final int rank;

  const LeaderboardEntry({
    required this.uid,
    required this.displayName,
    required this.stream,
    required this.totalStudyMinutes,
    required this.isCurrentUser,
    required this.rank,
  });
}

List<LeaderboardEntry> buildStudyLeaderboard(
  UserProfile profile,
  List<PeerScholar> peers, {
  int limit = 6,
}) {
  final combined = [
    (
      uid: profile.uid,
      displayName: profile.displayName,
      stream: profile.stream,
      totalStudyMinutes: profile.totalStudyMinutes,
      isCurrentUser: true,
    ),
    ...peers.map((p) => (
          uid: p.uid,
          displayName: p.displayName,
          stream: p.stream,
          totalStudyMinutes: p.totalStudyMinutes,
          isCurrentUser: false,
        )),
  ];

  combined.sort((a, b) {
    if (b.totalStudyMinutes != a.totalStudyMinutes) {
      return b.totalStudyMinutes.compareTo(a.totalStudyMinutes);
    }
    return a.displayName.compareTo(b.displayName);
  });

  final sliced = combined.take(limit).toList();
  return List.generate(sliced.length, (idx) {
    final e = sliced[idx];
    return LeaderboardEntry(
      uid: e.uid,
      displayName: e.displayName,
      stream: e.stream,
      totalStudyMinutes: e.totalStudyMinutes,
      isCurrentUser: e.isCurrentUser,
      rank: idx + 1,
    );
  });
}

String formatRelativeTime(String iso) {
  final parsed = DateTime.tryParse(iso);
  if (parsed == null) return 'Just now';
  final diffSec = DateTime.now().difference(parsed).inSeconds;
  if (diffSec < 60) return 'Just now';
  final min = diffSec ~/ 60;
  if (min < 60) return '${min}m ago';
  final hrs = min ~/ 60;
  if (hrs < 24) return '${hrs}h ago';
  return '${hrs ~/ 24}d ago';
}
