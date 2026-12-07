export const SERVICE_DAYS = ['Sunday', 'Monday', 'Wednesday', 'Friday'];
export const SERVICE_WEEKDAYS = { Sunday: 0, Monday: 1, Wednesday: 3, Friday: 5 };

export const getNigeriaDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(date);

export const addDays = (date, days) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const dateWeekday = (date) => new Date(`${date}T12:00:00.000Z`).getUTCDay();

export const startOfCurrentWeek = (today) => {
  const weekday = dateWeekday(today);
  return addDays(today, -weekday);
};

export const expectedDates = (today) => {
  const start = startOfCurrentWeek(today);
  const dates = [];
  for (let date = start; date <= today; date = addDays(date, 1)) {
    const serviceDay = SERVICE_DAYS.find((day) => SERVICE_WEEKDAYS[day] === dateWeekday(date));
    if (serviceDay) dates.push({ date, serviceDay });
  }
  return dates;
};
