export const formatDate = (value: string | number) =>
  new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });

export const formatDateTime = (value: string | number) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86_400], ["hour", 3600], ["minute", 60]];

/** "5 minutes ago" style times. */
export const formatRelative = (value: string | number) => {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  const unit = UNITS.find(([, size]) => Math.abs(seconds) >= size);
  return unit ? relative.format(Math.round(seconds / unit[1]), unit[0]) : "just now";
};

/** Turns Discord's "ManageChannels" into "Manage channels". */
export const readable = (name: string) => {
  const words = name.replace(/([a-z])([A-Z])/g, "$1 $2").replace("T T S", "TTS");
  return words.charAt(0) + words.slice(1).toLowerCase();
};

export const formatMinutes = (minutes: number) => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`);
