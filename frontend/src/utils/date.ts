const timezonePattern = /(?:Z|[+-]\d{2}:\d{2})$/i;

export function parseApiDate(value: string): Date {
  return new Date(timezonePattern.test(value) ? value : `${value}Z`);
}

export function formatApiDateTime(value: string): string {
  return parseApiDate(value).toLocaleString("zh-CN");
}

export function formatApiTime(value: string): string {
  return parseApiDate(value).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
