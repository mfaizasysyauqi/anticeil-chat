import React from 'react';
import dayjs from 'dayjs';
import type { CalendarEvent } from '@/shared/contracts/calendar/index';
import { buildCalendarMonthDays } from '@/shared/contracts/calendar/usecases/build-calendar-month-days.ts';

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
  const { days, selectedDateStr, selectedDayEvents } = buildCalendarMonthDays({
    currentDate,
    selectedDate,
    filteredEvents,
  });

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
