package com.khazna.app;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;

/** Calendar grid maths: column 0 is Saturday, the first column on an Arabic calendar. */
public final class Cal {

    private Cal() {}

    public static int column(LocalDate date) {
        DayOfWeek d = date.getDayOfWeek();
        // DayOfWeek: MONDAY=1 .. SUNDAY=7 ; want SATURDAY=0, SUNDAY=1, MONDAY=2 .. FRIDAY=6
        return (d.getValue() + 1) % 7;
    }

    public static int days(YearMonth month) {
        return month.lengthOfMonth();
    }
}
