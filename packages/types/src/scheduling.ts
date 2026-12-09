/**
 * Shared Core domain contracts for Lurexa Human Credits, Teacher Payroll Ledger,
 * and Zero-OAuth Calendar Bridge Scheduling.
 */

export type HumanCreditType =
  | "async_review"
  | "live_25m"
  | "live_50m"
  | "guided_pod";

export type HumanCreditBalances = Record<HumanCreditType, number>;

export interface HumanCreditAccount {
  userId: string;
  balances: HumanCreditBalances;
  updatedAt: string;
}

export type HumanCreditLedgerSource =
  | "paddle_transaction"
  | "manual_bank_transfer"
  | "guided_monthly_allowance"
  | "session_booking"
  | "session_cancellation_refund"
  | "paddle_adjustment_reversal";

export interface HumanCreditLedgerEntry {
  id: string;
  userId: string;
  creditType: HumanCreditType;
  delta: number;
  reason: string;
  source: HumanCreditLedgerSource;
  referenceId?: string;
  expiresAt?: string;
  createdAt: string;
}

export type TeacherPayoutWorkType =
  | "guided_pod_50m"
  | "guided_1on1_tactical_25m"
  | "guided_1on1_intensive_50m"
  | "b2c_async_review";

export type TeacherPayoutStatus =
  | "pending_completion"
  | "payable"
  | "voided_early_cancel"
  | "voided_teacher_cancel"
  | "paid";

export interface TeacherPayoutEntry {
  id: string;
  teacherId: string;
  sessionId?: string;
  reviewId?: string;
  workType: TeacherPayoutWorkType;
  learnerCount: number;
  baseAmountDop: number;
  seatBonusDop: number;
  totalAmountDop: number;
  fxRateDopPerUsd: number;
  amountUsd: number;
  status: TeacherPayoutStatus;
  payoutMonth: string;
  settledAt?: string;
  settledByAdminId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ScheduledSessionType =
  | "guided_pod"
  | "guided_1on1_tactical"
  | "guided_1on1_intensive"
  | "live_pack_25m"
  | "live_pack_50m";

export type ScheduledSessionStatus =
  | "scheduled"
  | "completed"
  | "canceled_by_student_early"
  | "canceled_by_student_late"
  | "student_no_show"
  | "canceled_by_teacher";

export interface TeacherCalendarProfile {
  teacherId: string;
  displayName: string;
  availabilityCalendarId: string;
  primaryCalendarEmail: string;
  staticMeetingUrl: string;
  timezone: string;
  minNoticeHours: number;
  bufferMinutes: number;
  maxPodSeats: number;
  active: boolean;
  updatedAt: string;
}

export interface CalendarTimeWindow {
  startUtcIso: string;
  endUtcIso: string;
  summary?: string;
}

export interface AvailabilitySlot {
  slotId: string;
  slotLockId: string;
  teacherId: string;
  teacherDisplayName?: string;
  startsAtUtcIso: string;
  endsAtUtcIso: string;
  durationMinutes: 25 | 50;
  sessionType: ScheduledSessionType;
  staticMeetingUrl?: string;
}

export interface ScheduledSession {
  id: string;
  slotLockId: string;
  teacherId: string;
  learnerIds: string[];
  sessionType: ScheduledSessionType;
  startsAtUtcIso: string;
  endsAtUtcIso: string;
  durationMinutes: 25 | 50;
  meetingUrl: string;
  calendarEventId: string;
  preClassMindBriefId?: string;
  status: ScheduledSessionStatus;
  creditTypeUsed: HumanCreditType;
  payoutLedgerEntryId: string;
  canceledAt?: string;
  cancelReason?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarSchedulingAdapter {
  listAvailableBlocks(input: {
    availabilityCalendarId: string;
    timeMinUtcIso: string;
    timeMaxUtcIso: string;
  }): Promise<CalendarTimeWindow[]>;
  queryBusyBlocks(input: {
    calendarEmails: string[];
    timeMinUtcIso: string;
    timeMaxUtcIso: string;
  }): Promise<CalendarTimeWindow[]>;
  upsertBookedEvent(input: {
    availabilityCalendarId: string;
    eventId: string;
    summary: string;
    description: string;
    startsAtUtcIso: string;
    endsAtUtcIso: string;
    meetingUrl: string;
  }): Promise<{ eventId: string; htmlLink?: string }>;
  deleteBookedEvent(input: {
    availabilityCalendarId: string;
    eventId: string;
  }): Promise<void>;
}
