import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from "@/components/themed-text";
import { useAmountVisibility } from "@/hooks/amount-visibility";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTheme } from "@/hooks/use-theme";
import { useMemo } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { readableTransactionDate } from "../../domain/dates";
import type { activityWeek } from "../../reporting/dashboard";
import {
  spendingCalendarRows,
  type homeReportingPeriod,
  type HomeReportingSelection,
} from "../../reporting/home-reporting";

type SpendingActivityProps = {
  days: ReturnType<typeof activityWeek>["days"];
  range: ReturnType<typeof homeReportingPeriod>;
  selection: HomeReportingSelection;
  paired: boolean;
  standalone: boolean;
  selectedDate: string;
  today: string;
  weekDifference?: number | null;
  onSelectDate: (date: string) => void;
};

/** Weekly tiles and the compact six-row monthly calendar share one daily series. */
export function SpendingActivity({
  days,
  range,
  selection,
  paired,
  standalone,
  selectedDate,
  today,
  weekDifference,
  onSelectDate,
}: SpendingActivityProps) {
  const theme = useTheme();
  const { formatAmount: formatMoney } = useAmountVisibility();
  const dark = useColorScheme() === "dark";
  const { fontScale, width } = useWindowDimensions();
  const monthly = range.period === "month";
  const calendar = useMemo(
    () => monthly ? spendingCalendarRows(days) : [],
    [monthly, days],
  );
  // Leave room for comparison labels when system text is enlarged.
  const calendarHeight = Math.ceil((!standalone ? 124 : 6 * Math.max(28, Math.min(40, (width - 66) / 7)) + 15) * Math.max(1, fontScale / 1.15));
  const hasExpenses = days.some((day) => day.expenses > 0);
  const spendingColors = dark
    ? [theme.background, "#422C32", "#70414D", "#C88F9B", "#F0BAC3"]
    : [theme.background, "#F3E5E7", "#E1BCC3", "#C98C98", "#B74450"];
  function spendingLevel(amount: number) {
    return amount === 0
      ? 0
      : amount < 15_000
        ? 1
        : amount < 30_000
          ? 2
          : amount < 50_000
            ? 3
            : 4;
  }
  const legend = (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 3,
      }}
    >
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={{ fontSize: 8, lineHeight: 12 }}
      >
        Less
      </ThemedText>
      {spendingColors.map((color, index) => (
        <View
          key={index}
          style={{
            width: 7,
            height: 7,
            borderRadius: 2,
            backgroundColor: color,
            borderWidth: index === 0 ? 1 : 0,
            borderColor: theme.border,
          }}
        />
      ))}
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={{ fontSize: 8, lineHeight: 12 }}
      >
        More
      </ThemedText>
    </View>
  );
  return (
    <View
      testID="spending-activity-card"
      style={{
        flexGrow: paired ? 58 : 0,
        flexBasis: paired ? 0 : 'auto',
        flexShrink: paired ? 1 : 0,
        width: paired ? 'auto' : '100%',
        minWidth: 0,
        padding: 8,
        borderRadius: 20,
        backgroundColor: theme.backgroundElement,
        gap: monthly ? 2 : 4,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons accessible={false} name="calendar-outline" size={14} color={theme.expense} style={{ padding: 1, borderRadius: 5, backgroundColor: theme.expenseSurface }} />
      <ThemedText
        type="small"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ flex: 1, fontSize: 10, lineHeight: 14 }}
        themeColor="textSecondary"
      >
        {monthly
          ? "SPENDING ACTIVITY"
          : selection === "last-week"
            ? "LAST WEEK"
            : "THIS WEEK"}
      </ThemedText>
      </View>
      {monthly ? (
        <>
          <View style={{ gap: 3 }}>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {["M", "T", "W", "T", "F", "S", "S"].map(
                (label, index) => (
                  <ThemedText
                    key={index}
                    type="small"
                    themeColor="textSecondary"
                    style={{
                      flex: 1,
                      textAlign: "center",
                      fontSize: 8,
                      lineHeight: 12,
                    }}
                  >
                    {label}
                  </ThemedText>
                ),
              )}
            </View>
            <View
              testID="spending-calendar"
              style={{ height: calendarHeight, gap: 3 }}
            >
              {calendar.map((row, weekIndex) => (
                <View
                  key={weekIndex}
                  testID="spending-calendar-row"
                  style={{ flex: 1, flexDirection: "row", gap: 3 }}
                >
                  {row.map((day, weekday) => {
                    const level = spendingLevel(day?.expenses ?? 0);
                    const ink = dark
                      ? level >= 3
                        ? theme.onAccent
                        : theme.text
                      : level === 4
                        ? "#FFFFFF"
                        : theme.text;
                    return (
                      <Pressable
                        key={weekday}
                        accessibilityRole={day ? 'button' : undefined}
                        accessibilityLabel={day ? readableTransactionDate(day.date) + ', ' + (day.date > today ? 'Upcoming' : formatMoney(day.expenses) + ' spent') : undefined}
                        accessibilityState={{ selected: day?.date === selectedDate, disabled: !day || day.date > today }}
                        disabled={!day || day.date > today}
                        onPress={() => { if (day) onSelectDate(day.date); }}
                        testID={
                          day ? "spending-calendar-day" : undefined
                        }
                        style={{
                          flex: 1,
                          minWidth: 0,
                          borderRadius: 3,
                          justifyContent: "center",
                          alignItems: "center",
                          backgroundColor: day
                            ? spendingColors[level]
                            : "transparent",
                          borderWidth: day ? 1 : 0,
                          borderColor: day?.date === selectedDate ? theme.text : day?.isToday ? theme.expense : theme.border,
                          opacity: day && day.date > today ? 0.5 : 1,
                        }}
                      >
                        {day ? (
                          <ThemedText
                            type="small"
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={{
                              fontSize: 9,
                              lineHeight: 12,
                              color: ink,
                              fontWeight: day.isToday ? "700" : "500",
                            }}
                          >
                            {Number(day.date.slice(8))}
                          </ThemedText>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
          {legend}
        </>
      ) : (
        <>
          <View style={{ flexGrow: 1, gap: 8, minHeight: 90 }}>
            <View style={{ flexGrow: 1, flexDirection: "row", gap: 3 }}>
              {days.map((day) => (
                <Pressable
                  key={day.date}
                  accessibilityRole="button"
                  accessibilityLabel={
                    readableTransactionDate(day.date) +
                    ", " +
                    formatMoney(day.expenses) +
                    " spent"
                  }
                  accessibilityState={{
                    selected: selectedDate === day.date,
                    disabled: day.date > today,
                  }}
                  disabled={day.date > today}
                  onPress={() =>
                    onSelectDate(day.date)
                  }
                  style={{
                    flex: 1,
                    minHeight: 44,
                    opacity: day.date > today ? 0.4 : 1,
                    justifyContent: "center",
                    gap: 5,
                  }}
                >
                  <View
                    style={{
                      width: "100%",
                      flexGrow: 1,
                      minHeight: 30,
                      borderRadius: 4,
                      backgroundColor:
                        spendingColors[spendingLevel(day.expenses)],
                      borderWidth: 1,
                      borderColor:
                        selectedDate === day.date
                          ? theme.text
                          : theme.border,
                    }}
                  />
                  <ThemedText
                    type="small"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      textAlign: "center",
                      fontSize: 9,
                      lineHeight: 13,
                      color: day.isToday
                        ? theme.expense
                        : theme.textSecondary,
                      fontWeight: day.isToday ? "700" : "400",
                    }}
                  >
                    {day.label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
            {legend}
          </View>
          {weekDifference != null || hasExpenses ? <ThemedText
            type="small"
            style={{ fontSize: 10, lineHeight: 14 }}
            themeColor="textSecondary"
          >
            {weekDifference != null
              ? weekDifference === 0
                ? "Same as previous week"
                : formatMoney(Math.abs(weekDifference), true) +
                  (weekDifference > 0 ? " more" : " less") +
                  " than previous week"
              : "Tap a tile for details"}
          </ThemedText> : null}
        </>
      )}
    </View>
  );
}
