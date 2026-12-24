import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { EventInput, DateSelectArg, EventClickArg } from "@fullcalendar/core";
import { Modal } from "../components/ui/modal";
import { useModal } from "../hooks/useModal";
import PageMeta from "../components/common/PageMeta";
import SessionBookings from "../components/bookings/SessionBookings";
import TrainerSessionActions from "../components/classes/TrainerSessionActions";
import { useAuth } from "../auth/auth.store";
import { hasPermission, PERMISSIONS } from "../auth/permissions";
import { useMyGyms } from "../features/gyms/gyms.hooks";
import type { GymResponse } from "../features/gyms/gyms.api";
import {
  useClasses,
  useClassSchedules,
  useCreateClassSchedule,
  useUpdateClassSchedule,
  useDeleteClassSchedule,
  useMySchedules,
  useTeamTrainers,
  trainerName,
} from "../features/classes/classes.hooks";
import type { ClassScheduleResponse } from "../features/classes/classes.api";

const statusColor: Record<string, string> = {
  SCHEDULED: "primary",
  IN_PROGRESS: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

const inputClass =
  "dark:bg-dark-900 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800";

const toLocalInput = (iso: string) => (iso ? iso.slice(0, 16) : "");

const Calendar: React.FC = () => {
  const { user } = useAuth();
  // Staff see the schedule; scheduling sessions needs classes:manage.
  const canSchedule = hasPermission(user, PERMISSIONS.CLASSES_MANAGE);
  // Trainers see every session's bookings, and change only their own sessions'.
  const isTrainer = hasPermission(user, PERMISSIONS.CLASSES_TEACH);
  const canRunBookings = hasPermission(user, PERMISSIONS.BOOKINGS_MANAGE);
  const { data: gyms = [] } = useMyGyms();
  const activeGymId = user?.gymId || gyms[0]?.id || "";
  const [selectedGymId, setSelectedGymId] = useState<string>(activeGymId);
  const effectiveGymId = selectedGymId || activeGymId;

  const navigate = useNavigate();
  const calendarRef = useRef<FullCalendar>(null);
  const { isOpen, openModal, closeModal } = useModal();

  const { data: schedules = [] } = useClassSchedules(effectiveGymId);
  const { data: classes = [] } = useClasses(effectiveGymId);
  const { data: trainers = [] } = useTeamTrainers();
  const { data: mySessions = [] } = useMySchedules();
  const createSchedule = useCreateClassSchedule();
  const updateSchedule = useUpdateClassSchedule();
  const deleteSchedule = useDeleteClassSchedule();

  const [editing, setEditing] = useState<ClassScheduleResponse | null>(null);
  const [classId, setClassId] = useState("");
  /** The trainer picked in the form; null until someone picks, so a session just taken isn't given up. */
  const [pickedTrainerId, setPickedTrainerId] = useState<string | null>(null);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const classNames = new Map(classes.map((c: { id: string; name: string }) => [c.id, c.name]));

  const trainerNames = new Map(trainers.map((t) => [t.id, trainerName(t)]));

  const events: EventInput[] = schedules.map((s) => ({
    id: s.id,
    title: [classNames.get(s.classId) ?? "Class", trainerNames.get(s.trainerId ?? "")].filter(Boolean).join(" · "),
    start: s.startTime,
    end: s.endTime,
    extendedProps: { calendar: statusColor[s.status?.toUpperCase()] ?? "primary" },
  }));

  // The latest copy: its booked count changes while the window is open.
  const session = editing && (schedules.find((s) => s.id === editing.id) ?? editing);
  const sessionClass = classes.find((c) => c.id === session?.classId);
  const capacity = session?.capacityOverride ?? sessionClass?.capacity ?? null;
  const bookedCount = session?.bookedCount ?? 0;
  const trainerId = pickedTrainerId ?? session?.trainerId ?? "";
  const isMine = !!session && mySessions.some((s) => s.id === session.id);
  const isUpcoming = !!session && session.status === "SCHEDULED" && new Date(session.startTime) > new Date();

  const resetForm = () => {
    setConfirmDelete(false);
    setEditing(null);
    setClassId("");
    setPickedTrainerId(null);
    setStartTime("");
    setEndTime("");
  };

  const handleDateSelect = (selectInfo: DateSelectArg) => {
    resetForm();
    const startOfDay = `${selectInfo.startStr.slice(0, 10)}T09:00`;
    setStartTime(startOfDay);
    setEndTime(`${selectInfo.startStr.slice(0, 10)}T10:00`);
    openModal();
  };

  const handleEventClick = (clickInfo: EventClickArg) => {
    const schedule = schedules.find((s) => s.id === clickInfo.event.id);
    if (!schedule) return;
    setConfirmDelete(false);
    setEditing(schedule);
    setClassId(schedule.classId);
    setPickedTrainerId(null);
    setStartTime(toLocalInput(schedule.startTime));
    setEndTime(toLocalInput(schedule.endTime));
    openModal();
  };

  const handleSave = () => {
    if (!classId || !startTime || !endTime || !effectiveGymId) return;
    const payload = { gymId: effectiveGymId, classId, startTime, endTime, trainerId: trainerId || undefined };
    const onSuccess = () => {
      closeModal();
      resetForm();
    };
    if (editing) {
      // The update replaces the whole session, so send back what this form doesn't show.
      const data = {
        ...payload,
        areaId: editing.areaId ?? undefined,
        capacityOverride: editing.capacityOverride ?? undefined,
        priceOverride: editing.priceOverride ?? undefined,
      };
      updateSchedule.mutate({ id: editing.id, data }, { onSuccess });
    } else {
      createSchedule.mutate(payload, { onSuccess });
    }
  };

  const handleDelete = () => {
    if (!editing) return;
    if (bookedCount > 0 && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteSchedule.mutate(editing.id, {
      onSuccess: () => {
        closeModal();
        resetForm();
      },
    });
  };

  const isSaving = createSchedule.isPending || updateSchedule.isPending;

  return (
    <>
      <PageMeta
        title="Class Calendar | GymMateHub"
        description="Manage your gym class schedule and bookings."
      />
      <div className="space-y-4">
        {gyms.length > 1 && (
          <div className="flex justify-end">
            <select
              value={effectiveGymId}
              onChange={(e) => setSelectedGymId(e.target.value)}
              className="h-10 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm text-gray-800 dark:text-white focus:outline-none"
            >
              {(gyms as GymResponse[]).map((g: GymResponse) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="custom-calendar">
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: canSchedule ? "prev,next addEventButton" : "prev,next",
                center: "title",
                right: "dayGridMonth,timeGridWeek,timeGridDay",
              }}
              events={events}
              selectable={canSchedule}
              select={handleDateSelect}
              eventClick={handleEventClick}
              eventContent={renderEventContent}
              customButtons={{
                addEventButton: {
                  text: "Schedule Class +",
                  click: () => {
                    resetForm();
                    openModal();
                  },
                },
              }}
            />
          </div>
          <Modal
            isOpen={isOpen}
            onClose={closeModal}
            className="max-w-[700px] p-6 lg:p-10"
          >
            <div className="flex max-h-[80vh] flex-col px-2 overflow-y-auto custom-scrollbar">
              <div>
                <h5 className="mb-2 font-semibold text-gray-800 modal-title text-theme-xl dark:text-white/90 lg:text-2xl">
                  {!editing ? "Schedule Class Session" : canSchedule ? "Edit Class Session" : "Class Session"}
                </h5>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Sessions appear on the members' mobile app for booking.
                </p>
              </div>
              {/* Without classes:manage the session can be read, not changed. */}
              <fieldset className="mt-8" disabled={!canSchedule}>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
                    Class
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select a class…</option>
                    {classes.map((c: { id: string; name: string }) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {classes.length === 0 && (
                    <div className="mt-2 flex items-center justify-between p-2.5 rounded-lg bg-warning-50 dark:bg-warning-500/10 text-xs text-warning-700 dark:text-warning-400">
                      <span>No classes registered yet for this gym.</span>
                      <button
                        type="button"
                        onClick={() => {
                          closeModal();
                          navigate("/classes");
                        }}
                        className="font-semibold underline hover:text-warning-800"
                      >
                        Create Class →
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <label htmlFor="session-trainer" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
                    Trainer
                  </label>
                  <select
                    id="session-trainer"
                    value={trainerId}
                    onChange={(e) => setPickedTrainerId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">No trainer yet</option>
                    {trainers.map((t) => (
                      <option key={t.id} value={t.id}>{trainerName(t)}</option>
                    ))}
                    {/* Someone who has left still shows on the sessions they were given. */}
                    {trainerId && !trainerNames.has(trainerId) && <option value={trainerId}>Former trainer</option>}
                  </select>
                  {canSchedule && !trainerId && (
                    <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">Any trainer can take a class without one.</p>
                  )}
                </div>

                <div className="mt-6">
                  <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
                    Starts
                  </label>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="mt-6">
                  <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
                    Ends
                  </label>
                  <input
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </fieldset>
              {session && isTrainer && isUpcoming && (isMine || !session.trainerId) && (
                <div className="mt-6">
                  <TrainerSessionActions
                    key={`${session.id}-${isMine}`}
                    sessionId={session.id}
                    label={classNames.get(session.classId) ?? "class"}
                    isMine={isMine}
                  />
                </div>
              )}
              {session && (canRunBookings || isTrainer) && (
                <SessionBookings
                  key={session.id}
                  gymId={effectiveGymId}
                  scheduleId={session.id}
                  session={session}
                  capacity={capacity}
                  readOnly={!canRunBookings && !isMine}
                />
              )}
              {confirmDelete && (
                <p role="alert" className="mt-6 text-sm text-error-600 dark:text-error-400">
                  {bookedCount === 1 ? "1 member is booked" : `${bookedCount} members are booked`} on this session.
                  Deleting it removes their bookings, and they aren't told.
                </p>
              )}
              <div className="flex items-center gap-3 mt-6 modal-footer sm:justify-end">
                {editing && canSchedule && (
                  <button
                    onClick={handleDelete}
                    disabled={deleteSchedule.isPending}
                    type="button"
                    className="flex justify-center rounded-lg border border-error-300 px-4 py-2.5 text-sm font-medium text-error-600 hover:bg-error-50 dark:border-error-700 dark:text-error-400 dark:hover:bg-error-500/10 disabled:opacity-50 sm:mr-auto"
                  >
                    {confirmDelete ? "Delete anyway" : "Delete"}
                  </button>
                )}
                <button
                  onClick={closeModal}
                  type="button"
                  className="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] sm:w-auto"
                >
                  Close
                </button>
                {canSchedule && (
                  <button
                    onClick={handleSave}
                    disabled={isSaving || !classId || !startTime || !endTime}
                    type="button"
                    className="btn btn-success btn-update-event flex w-full justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed sm:w-auto"
                  >
                    {editing ? "Save Changes" : "Schedule"}
                  </button>
                )}
              </div>
            </div>
          </Modal>
        </div>
      </div>
    </>
  );
};

const renderEventContent = (eventInfo: {
  timeText: string;
  event: { title: string; extendedProps: { calendar: string } };
}) => {
  const colorClass = `fc-bg-${eventInfo.event.extendedProps.calendar.toLowerCase()}`;
  return (
    <div
      className={`event-fc-color flex fc-event-main ${colorClass} p-1 rounded-sm`}
    >
      <div className="fc-daygrid-event-dot"></div>
      <div className="fc-event-time">{eventInfo.timeText}</div>
      <div className="fc-event-title">{eventInfo.event.title}</div>
    </div>
  );
};

export default Calendar;
