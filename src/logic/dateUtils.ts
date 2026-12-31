export function getDateForWeekAndDay(week: number, day: number, season = 1): Date {
    // Day 1 is always a Monday. Season 1 starts Monday 31 August 2026;
    // subsequent seasons start on the Monday closest to 31 August of that year.
    const baseYear = 2026 + Math.max(0, Math.floor(season) - 1);
    let start: Date;
    if (baseYear === 2026) {
        start = new Date(2026, 7, 31);
    } else {
        const aug31 = new Date(baseYear, 7, 31);
        const dow = aug31.getDay();
        const diffToMon = dow === 0 ? 1 : 1 - dow;
        start = new Date(baseYear, 7, 31 + diffToMon);
    }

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
