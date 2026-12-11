// Helpers for <input type="date"> / <input type="time">, which work in the
// user's local timezone. (toISOString() is UTC and gives the wrong day for
// anyone ahead of or behind UTC around midnight.)
const pad = (value: number) => value.toString().padStart(2, "0");

export const toDateInputValue = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toTimeInputValue = (date: Date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export const combineDateAndTime = (date: string, time: string) =>
  new Date(`${date}T${time}`);

export const formatDateTime = (value: string | Date) =>
  new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

// 125 -> "2:05"
export const formatCountdown = (totalSeconds: number) => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return hours > 0
    ? `${hours}:${pad(mins)}:${pad(secs)}`
    : `${mins}:${pad(secs)}`;
};
