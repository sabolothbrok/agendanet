"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Cambia la fecha del calendario (`?date=`) mostrando la nueva al instante.
 * `isLoading` sigue activo hasta que llegan los datos de esa fecha.
 */
export function useCalendarDate(date) {
  const router = useRouter();
  const [isLoading, startTransition] = useTransition();
  const [shownDate, setShownDate] = useOptimistic(date);

  function changeDate(next) {
    if (!next || next === shownDate) return;
    startTransition(() => {
      setShownDate(next);
      router.push(`?date=${next}`, { scroll: false });
    });
  }

  return { shownDate, changeDate, isLoading };
}
