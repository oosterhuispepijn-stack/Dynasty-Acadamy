export function getDateForWeekAndDay(week: number, day: number): Date {
    // Day 1 is a Monday: Monday 31 August 2026 (Saturday = day 6, Sunday = day 7).
    const start = new Date(2026, 7, 31);

    // Calculate how many break days to add based on the match week
    let breakDays = 0;
    if (week > 5) breakDays += 7;   // Oct international break
    if (week > 9) breakDays += 7;   // Nov international break
    if (week > 17) breakDays += 28; // Dec/Jan winter break (4 weeks)
    if (week > 25) breakDays += 7;   // Mar international break

    const elapsedDays = (week - 1) * 7 + (day - 1) + breakDays;
    const date = new Date(start.getTime());
    date.setDate(start.getDate() + elapsedDays);
    return date;
}
