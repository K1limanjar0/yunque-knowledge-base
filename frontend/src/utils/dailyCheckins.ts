export function getCheckinActionLabel(checkedToday: boolean): string {
  return checkedToday ? "今日已签到" : "立即签到";
}

export function getStreakLabel(currentStreak: number): string {
  if (currentStreak <= 0) {
    return "暂无连续签到";
  }

  return `已连续签到 ${currentStreak} 天`;
}
