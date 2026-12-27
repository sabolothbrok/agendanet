"use client";

import { unstable_rethrow } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useTransition } from "react";
import DayCalendar from "@/components/DayCalendar";
import PremiumBadge from "@/components/PremiumBadge";
import Spinner from "@/components/Spinner";
import { customerBook } from "@/app/actions/customer";
import { useCalendarDate } from "@/hooks/useCalendarDate";
import { useToast } from "@/hooks/useToast";
import {
  addMinutes,
  combineDateAndTime,
  formatDate,
  formatDateShort,
  formatTime,
  isSlotBookable,
  isSlotStartInPast,
  resolveHours,
} from "@/lib/utils";
import { formatOptionalPrice } from "@/lib/utils";

export default function BookingClient({
  slug,
  business,
  date,
  calendarData,
  services,
  customerId,
}) {
  const { shownDate, changeDate, isLoading } = useCalendarDate(date);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedServices, setSelectedServices] = useState([]);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const servicesRef = useRef(null);
  const submitRef = useRef(null);
  const [submitVisible, setSubmitVisible] = useState(true);

  // La barra fija solo hace falta mientras el botón del formulario no se ve.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setSubmitVisible(entry.isIntersecting),
      { rootMargin: "0px 0px -64px 0px" }
    );
    observer.observe(submitRef.current);
    return () => observer.disconnect();
  }, []);

  const duration = (() => {
    if (!business.show_services_list || !selectedServices.length) {
      return business.min_appointment_minutes;
    }
    const total = services
      .filter((s) => selectedServices.includes(s.id))
      .reduce((sum, s) => sum + s.duration_minutes, 0);
    return Math.max(total, business.min_appointment_minutes);
  })();

  const hours = resolveHours(business, date);

  const slotIsValid = selectedSlot
    ? !hours.isClosed &&
      isSlotBookable({
        spaceId: selectedSlot.spaceId,
        time: selectedSlot.time,
        dateStr: date,
        duration,
        openHour: hours.openHour,
        closeHour: hours.closeHour,
        appointments: calendarData.appointments,
        blocks: calendarData.blocks,
      })
    : false;

  const validationMessage = selectedSlot
    ? hours.isClosed
      ? "El negocio no atiende este día."
      : isSlotStartInPast(date, selectedSlot.time)
        ? "Ese horario ya pasó."
        : !slotIsValid
          ? "Ese horario ya no alcanza para la duración seleccionada."
          : ""
    : "";

  function handleSelectSlot(slot) {
    setError("");
    setSelectedSlot(slot);
  }

  function toggleService(id) {
    setError("");
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedSlot) {
      setError("Selecciona un espacio y hora en el calendario.");
      return;
    }
    if (!slotIsValid) {
      setError("Ese horario ya no alcanza para la duración seleccionada.");
      return;
    }
    setError("");
    const fd = new FormData();
    fd.set("date", date);
    fd.set("time", selectedSlot.time);
    fd.set("spaceId", selectedSlot.spaceId);
    selectedServices.forEach((id) => fd.append("serviceIds", id));

    startTransition(async () => {
      try {
        const res = await customerBook(slug, fd);
        if (res?.error) {
          setError(res.error);
          toast.error(res.error);
        }
      } catch (err) {
        unstable_rethrow(err);
        setError("No se pudo completar la reserva. Intenta de nuevo.");
        toast.error("No se pudo completar la reserva.");
      }
    });
  }

  const previewStart =
    selectedSlot && slotIsValid ? combineDateAndTime(date, selectedSlot.time) : null;
  const previewEnd = previewStart ? addMinutes(previewStart, duration) : null;
  const displayError = validationMessage || error;
  const showsServices = business.show_services_list && services.length > 0;
  const needsServices = showsServices && selectedServices.length === 0;
  const submitDisabled = isPending || isLoading || !slotIsValid;
  const submitLabel = isPending
    ? "Enviando..."
    : business.require_booking_approval
      ? "Solicitar reserva"
      : "Confirmar reserva";

  return (
    <div className="max-w-full min-w-0 space-y-6">
      <DayCalendar
        mode="customer"
        business={business}
        spaces={calendarData.spaces}
        appointments={calendarData.appointments}
        blocks={calendarData.blocks}
        date={date}
        shownDate={shownDate}
        isLoading={isLoading}
        onDateChange={changeDate}
        onSelectSlot={handleSelectSlot}
        selectedSlot={selectedSlot}
        slotDuration={duration}
        currentCustomerId={customerId}
      />

      <form id="booking-form" onSubmit={handleSubmit} className="card space-y-4 p-4 sm:p-6">
        {showsServices && (
          <div ref={servicesRef} className="scroll-mt-28">
            <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">Servicios</h3>
            <div className="mt-2 space-y-2">
              {services.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-lg border border-gray-200 px-3 py-2 text-sm hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                >
                  <span className="flex min-w-0 items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5 shrink-0"
                      checked={selectedServices.includes(s.id)}
                      onChange={() => toggleService(s.id)}
                    />
                    <span className="min-w-0 break-words">
                      {s.name}
                      {s.is_premium && <PremiumBadge compact className="ml-1 align-middle" />}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-gray-500 dark:text-gray-400">
                    {s.duration_minutes} min · {formatOptionalPrice(s.price)}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence>
          {previewStart && (
            <motion.div
              className="rounded-lg bg-gray-50 p-4 text-sm dark:bg-gray-800"
              initial={{ opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="font-medium text-gray-900 dark:text-gray-100">Resumen</p>
              <p className="mt-1 text-gray-600 dark:text-gray-400">{formatDate(previewStart)}</p>
              <p className="text-gray-600 dark:text-gray-400">
                {formatTime(previewStart)} – {formatTime(previewEnd)} ({duration} min)
              </p>
              {business.require_booking_approval && (
                <p className="mt-2 text-amber-800 dark:text-amber-400">
                  El negocio debe aprobar esta solicitud.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {displayError && <p className="text-sm text-red-600 dark:text-red-400">{displayError}</p>}

        <button
          ref={submitRef}
          type="submit"
          disabled={submitDisabled}
          className="btn btn-primary w-full"
        >
          {isPending && <Spinner />}
          {submitLabel}
        </button>
      </form>

      <AnimatePresence>
        {previewStart && !submitVisible && (
          <motion.div
            className="booking-bar"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="booking-bar-inner">
              <div className="min-w-0 text-sm">
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {formatTime(previewStart)} – {formatTime(previewEnd)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {formatDateShort(previewStart)} · {duration} min
                </p>
              </div>
              {needsServices ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    servicesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className="btn btn-primary shrink-0"
                >
                  Elegir servicios
                </button>
              ) : (
                <button
                  type="submit"
                  form="booking-form"
                  disabled={submitDisabled}
                  className="btn btn-primary shrink-0"
                >
                  {isPending && <Spinner />}
                  {submitLabel}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
