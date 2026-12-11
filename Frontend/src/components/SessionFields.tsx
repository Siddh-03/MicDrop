import { CalendarDays, Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GRACE_OPTIONS } from "@/lib/session";
import { toDateInputValue, toTimeInputValue } from "@/lib/datetime";
import type { SessionFormValues } from "@/lib/session-form";

interface SessionFieldsProps {
  values: SessionFormValues;
  onChange: (values: SessionFormValues) => void;
  idPrefix?: string;
}

// Title, date, time and grace period. Shared by "create" and "edit".
const SessionFields = ({
  values,
  onChange,
  idPrefix = "session",
}: SessionFieldsProps) => {
  const now = new Date();
  const today = toDateInputValue(now);
  now.setMinutes(now.getMinutes() + 1);
  const minTime = values.date === today ? toTimeInputValue(now) : undefined;

  // Keep an existing value selectable even if it is not one of the presets.
  const graceOptions = GRACE_OPTIONS.includes(Number(values.gracePeriod))
    ? GRACE_OPTIONS
    : [...GRACE_OPTIONS, Number(values.gracePeriod)].sort((a, b) => a - b);

  const set = (patch: Partial<SessionFormValues>) =>
    onChange({ ...values, ...patch });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-title`}>Session title</Label>
        <Input
          id={`${idPrefix}-title`}
          type="text"
          required
          maxLength={120}
          placeholder="e.g. Product launch keynote"
          className="h-12"
          value={values.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-date`}>Date</Label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={`${idPrefix}-date`}
              type="date"
              required
              className="h-12 pl-10"
              min={today}
              value={values.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-time`}>Start time</Label>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={`${idPrefix}-time`}
              type="time"
              required
              className="h-12 pl-10"
              min={minTime}
              value={values.time}
              onChange={(e) => set({ time: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-grace`}>Grace period</Label>
        <Select
          value={values.gracePeriod}
          onValueChange={(gracePeriod) => set({ gracePeriod })}
        >
          <SelectTrigger id={`${idPrefix}-grace`} className="h-12">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {graceOptions.map((minutes) => (
              <SelectItem key={minutes} value={String(minutes)}>
                {minutes} {minutes === 1 ? "minute" : "minutes"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Voting stays locked for this long after you go live, so you can find
          your rhythm first.
        </p>
      </div>
    </div>
  );
};

export default SessionFields;
