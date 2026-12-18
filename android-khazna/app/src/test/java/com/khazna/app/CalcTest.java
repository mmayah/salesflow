package com.khazna.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class CalcTest {

    @Test
    public void respectsOperatorPrecedence() {
        assertEquals("14", Calc.eval("2+3\u00d74"));
        assertEquals("5", Calc.eval("2+3"));
        assertEquals("2.5", Calc.eval("10\u00f74"));
        assertEquals("1", Calc.eval("7-6"));
    }

    @Test
    public void handlesDecimalsAndPercent() {
        assertEquals("0.05", Calc.eval("5%"));
        assertEquals("1.5", Calc.eval("1.5"));
        assertEquals("3", Calc.eval("1.5+1.5"));
    }

    @Test
    public void rejectsBrokenInput() {
        assertNull(Calc.eval(""));
        assertNull(Calc.eval("5+"));
        assertNull(Calc.eval("5\u00f70"));
        assertNull(Calc.eval("++"));
    }

    @Test
    public void pinIsHashedNotStoredPlain() {
        String h = Prefs.hash("1234");
        assertEquals(64, h.length());
        assertEquals(h, Prefs.hash("1234"));
        org.junit.Assert.assertNotEquals(h, Prefs.hash("1235"));
    }
}
