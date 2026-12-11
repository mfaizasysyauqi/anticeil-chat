import React from 'react';
import dayjs from 'dayjs';
import type { CalendarEvent } from '@/features/calendar/domain/entities/index';

export interface UseCalendarMonthDaysParams {
  currentDate: dayjs.Dayjs;
  setCurrentDate: React.Dispatch<React.SetStateAction<dayjs.Dayjs>>;
  selectedDate: dayjs.Dayjs;
  setSelectedDate: React.Dispatch<React.SetStateAction<dayjs.Dayjs>>;
  filteredEvents: CalendarEvent[];
}

export function useCalendarMonthDays({
  currentDate,
  setCurrentDate,
  selectedDate,
  setSelectedDate,
  filteredEvents,
}: UseCalendarMonthDaysParams) {
  const startOfMonth = currentDate.startOf('month');
  const daysInMonth = currentDate.daysInMonth();
  const startDayOfWeek = (startOfMonth.day() + 6) % 7;

  const days: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];

  const prevMonth = currentDate.subtract(1, 'month');
  const prevMonthDays = prevMonth.daysInMonth();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    days.push({
      dayNumber: d,
      dateStr: prevMonth.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    days.push({
      dayNumber: d,
      dateStr: currentDate.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: true,
    });
  }

  const remainingDays = (7 - (days.length % 7)) % 7;
  const nextMonth = currentDate.add(1, 'month');
  for (let d = 1; d <= remainingDays; d++) {
    days.push({
      dayNumber: d,
      dateStr: nextMonth.date(d).format('YYYY-MM-DD'),
      isCurrentMonth: false,
    });
  }

  const selectedDateStr = selectedDate.format('YYYY-MM-DD');
  const selectedDayEvents = filteredEvents.filter((ev) =>
    ev.startTime.startsWith(selectedDateStr)
  );

  const handlePrevMonth = () => setCurrentDate((prev) => prev.subtract(1, 'month'));
  const handleNextMonth = () => setCurrentDate((prev) => prev.add(1, 'month'));
  const handleToday = () => {
    const now = dayjs();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  return {
    days,
    selectedDateStr,
    selectedDayEvents,
    handlePrevMonth,
    handleNextMonth,
    handleToday,
  };
}
