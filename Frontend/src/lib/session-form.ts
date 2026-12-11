export interface SessionFormValues {
  title: string;
  date: string;
  time: string;
  gracePeriod: string;
}

export const emptySessionForm = (): SessionFormValues => ({
  title: "",
  date: "",
  time: "",
  gracePeriod: "5",
});

export const isSessionFormComplete = (values: SessionFormValues) =>
  values.title.trim().length > 0 && !!values.date && !!values.time;
