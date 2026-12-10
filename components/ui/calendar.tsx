"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { usePreferences } from "@/components/providers/PreferencesProvider";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

// Defined at module level so DayPicker gets stable component types instead
// of new ones on every render (which remounts the icons).
const IconLeft = () => <ChevronLeft className="h-4 w-4" />;
const IconRight = () => <ChevronRight className="h-4 w-4" />;
const calendarComponents = { IconLeft, IconRight };

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  weekStartsOn,
  ...props
}: CalendarProps) {
  const { preferences } = usePreferences();
  const startDay = weekStartsOn ?? preferences.weekStartDay;

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      weekStartsOn={startDay}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell: "text-brand-muted rounded-md w-9 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-brand-ink/5 [&:has([aria-selected])]:bg-brand-ink/5 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
        day: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 p-0 font-normal text-brand-ink aria-selected:opacity-100",
        ),
        day_range_end: "day-range-end",
        day_selected:
          "bg-brand-ink text-brand-cream hover:bg-brand-ink hover:text-brand-cream focus:bg-brand-ink focus:text-brand-cream",
        day_today: "bg-brand-accent/20 text-brand-ink",
        day_outside:
          "day-outside text-brand-muted opacity-50 aria-selected:bg-brand-ink/5 aria-selected:text-brand-muted aria-selected:opacity-30",
        day_disabled: "text-brand-muted opacity-50",
        day_range_middle:
          "aria-selected:bg-brand-ink/5 aria-selected:text-brand-ink",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={calendarComponents}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
