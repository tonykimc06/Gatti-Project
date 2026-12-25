import { useSyncExternalStore } from 'react';
import { selectedAppointmentDraft, selectedInvitee, timeCandidates } from '@/data/appointments';
import type { AppointmentThread, SelectedAppointmentDraft, SelectedInvitee, TimeCandidate } from '@/data/types';

type AppointmentDraftState = {
  invitee: SelectedInvitee;
  draft: SelectedAppointmentDraft;
  candidates: TimeCandidate[];
  selectedCandidateId: string | null;
  pendingThreads: AppointmentThread[];
};

export type AppointmentResponseState = NonNullable<AppointmentThread['responseState']>;

type PersistedAppointmentDraftState = Pick<AppointmentDraftState, 'draft' | 'selectedCandidateId' | 'pendingThreads'>;

type MockStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

const PERSISTENCE_KEY = 'gatti_2:mock-appointment-draft:v1';

const initialState: AppointmentDraftState = {
  invitee: selectedInvitee,
  draft: selectedAppointmentDraft,
  candidates: timeCandidates,
  selectedCandidateId: null,
  pendingThreads: [],
};

export const fallbackPendingAppointmentThread: AppointmentThread = {
  id: 'pending-cafe-minjun',
  sender: selectedInvitee.name,
  title: selectedAppointmentDraft.title,
  status: '응답 대기',
  time: '오늘 19:30 - 21:30',
  place: '서울대입구역 근처',
  message: `${selectedInvitee.name}님의 응답을 기다리고 있어요`,
  unread: 0,
  expanded: true,
  avatar: selectedInvitee.avatar,
  icon: 'cafe-outline',
  waiting: true,
  responseState: 'pending',
  proposalCycle: 0,
  lastAction: 'initial_sent',
};

function getMockStorage(): MockStorage | null {
  const storage = (globalThis as { localStorage?: MockStorage }).localStorage;

  if (!storage) return null;

  return storage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidDraft(value: unknown): value is SelectedAppointmentDraft {
  return (
    isRecord(value) &&
    typeof value.title === 'string' &&
    typeof value.duration === 'string' &&
    typeof value.range === 'string' &&
    typeof value.message === 'string'
  );
}

function isValidPendingThread(value: unknown): value is AppointmentThread {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.sender === 'string' &&
    typeof value.title === 'string' &&
    typeof value.status === 'string' &&
    typeof value.time === 'string' &&
    typeof value.place === 'string' &&
    typeof value.message === 'string' &&
    typeof value.unread === 'number' &&
    typeof value.expanded === 'boolean' &&
    typeof value.avatar === 'string' &&
    typeof value.icon === 'string'
  );
}

function readPersistedState(): PersistedAppointmentDraftState | null {
  try {
    const raw = getMockStorage()?.getItem(PERSISTENCE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;

    const pendingThreads = Array.isArray(parsed.pendingThreads)
      ? parsed.pendingThreads.filter(isValidPendingThread)
      : [];

    return {
      draft: isValidDraft(parsed.draft) ? parsed.draft : selectedAppointmentDraft,
      selectedCandidateId: typeof parsed.selectedCandidateId === 'string' ? parsed.selectedCandidateId : null,
      pendingThreads,
    };
  } catch {
    return null;
  }
}

function writePersistedState(nextState: AppointmentDraftState) {
  try {
    const persisted: PersistedAppointmentDraftState = {
      draft: nextState.draft,
      selectedCandidateId: nextState.selectedCandidateId,
      pendingThreads: nextState.pendingThreads,
    };

    getMockStorage()?.setItem(PERSISTENCE_KEY, JSON.stringify(persisted));
  } catch {
    // Mock persistence should never break the app flow.
  }
}

function clearPersistedState() {
  try {
    getMockStorage()?.removeItem(PERSISTENCE_KEY);
  } catch {
    // Ignore storage failures and keep the in-memory fallback.
  }
}

function createInitialState(): AppointmentDraftState {
  const persistedState = readPersistedState();

  return {
    ...initialState,
    ...(persistedState ?? {}),
  };
}

let state = createInitialState();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(updater: (prev: AppointmentDraftState) => AppointmentDraftState) {
  state = updater(state);
  writePersistedState(state);
  emit();
}

export function subscribeAppointmentDraft(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAppointmentDraftSnapshot() {
  return state;
}

export function useAppointmentDraftStore() {
  return useSyncExternalStore(subscribeAppointmentDraft, getAppointmentDraftSnapshot, getAppointmentDraftSnapshot);
}

export function updateAppointmentDraft(nextDraft: Partial<SelectedAppointmentDraft>) {
  setState((prev) => ({
    ...prev,
    draft: {
      ...prev.draft,
      ...nextDraft,
    },
  }));
}

export function selectTimeCandidate(candidateId: string | null) {
  setState((prev) => ({
    ...prev,
    selectedCandidateId: candidateId,
  }));
}

export function getSelectedTimeCandidate() {
  return state.candidates.find((candidate) => candidate.id === state.selectedCandidateId) ?? state.candidates[0];
}

export function getPendingAppointmentThread(id?: string | string[]) {
  const targetId = Array.isArray(id) ? id[0] : id;

  if (!targetId) return state.pendingThreads[0] ?? fallbackPendingAppointmentThread;

  return state.pendingThreads.find((thread) => thread.id === targetId) ?? fallbackPendingAppointmentThread;
}

function hasResuggestHistory(thread?: AppointmentThread) {
  return (thread?.proposalCycle ?? 0) > 0 || thread?.lastAction === 'resuggest_sent';
}

function getResponsePatch(nextState: AppointmentResponseState, thread?: AppointmentThread): Partial<AppointmentThread> {
  const wasResuggested = hasResuggestHistory(thread);

  if (nextState === 'accepted') {
    return {
      status: '확정됨',
      message: wasResuggested
        ? `${state.invitee.name}님이 다시 제안한 시간을 수락했어요. 약속이 확정됐어요`
        : `${state.invitee.name}님이 약속을 수락했어요. 캘린더에 추가됐어요`,
      unread: 1,
      expanded: true,
      waiting: true,
      responseState: 'accepted',
      ...(thread?.responseState === 'resuggested' && thread.alternateTime ? { time: thread.alternateTime } : {}),
      alternateTime: undefined,
      alternateMessage: undefined,
      lastAction: 'accepted',
    };
  }

  if (nextState === 'declined') {
    return {
      status: '거절됨',
      message: wasResuggested
        ? `${state.invitee.name}님이 다시 제안한 시간도 어렵다고 답했어요`
        : `${state.invitee.name}님이 이번 시간은 어렵다고 답했어요`,
      unread: 1,
      expanded: true,
      waiting: true,
      responseState: 'declined',
      lastAction: 'declined',
    };
  }

  if (nextState === 'resuggested') {
    return {
      status: '재제안 받음',
      message: `${state.invitee.name}님이 다른 시간을 제안했어요`,
      unread: 1,
      expanded: true,
      waiting: true,
      responseState: 'resuggested',
      alternateTime: '내일 14:00 - 16:00',
      alternateMessage: '내일 오후는 가능해요. 이 시간은 어때요?',
      lastAction: 'resuggested',
    };
  }

  return {
    status: '응답 대기',
    message: wasResuggested
      ? `${state.invitee.name}님에게 다른 시간을 다시 제안했어요`
      : `${state.invitee.name}님의 응답을 기다리고 있어요`,
    unread: 0,
    expanded: true,
    waiting: true,
    responseState: 'pending',
    alternateTime: undefined,
    alternateMessage: undefined,
    lastAction: wasResuggested ? 'resuggest_sent' : 'initial_sent',
  };
}

export function updateAppointmentResponseState(threadId: string, nextState: AppointmentResponseState) {
  setState((prev) => ({
    ...prev,
    pendingThreads: prev.pendingThreads.some((thread) => thread.id === threadId)
      ? prev.pendingThreads.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                ...getResponsePatch(nextState, thread),
              }
            : thread,
        )
      : [
          {
            ...fallbackPendingAppointmentThread,
            id: threadId,
            ...getResponsePatch(nextState, fallbackPendingAppointmentThread),
          },
          ...prev.pendingThreads,
        ],
  }));
}

export function resetAppointmentMockState() {
  clearPersistedState();
  state = initialState;
  emit();
}

function formatPendingTime(candidate: TimeCandidate) {
  return `${candidate.day} ${candidate.time}`;
}

type SendAppointmentProposalOptions = {
  threadId?: string | string[];
  mode?: string | string[];
};

export function sendAppointmentProposal(options: SendAppointmentProposalOptions = {}) {
  const candidate = getSelectedTimeCandidate();
  const title = state.draft.title.trim() || selectedAppointmentDraft.title;
  const targetThreadId = Array.isArray(options.threadId) ? options.threadId[0] : options.threadId;
  const mode = Array.isArray(options.mode) ? options.mode[0] : options.mode;
  const isResuggest = mode === 'resuggest' && targetThreadId;
  const pendingTime = formatPendingTime(candidate);
  const existingThread = targetThreadId ? state.pendingThreads.find((thread) => thread.id === targetThreadId) : undefined;
  const nextProposalCycle = isResuggest ? (existingThread?.proposalCycle ?? 0) + 1 : 0;
  const pendingThread: AppointmentThread = {
    id: targetThreadId ?? `pending-${state.invitee.id}-${candidate.id}-${title}`,
    sender: state.invitee.name,
    title,
    status: '응답 대기',
    time: pendingTime,
    place: '서울대입구역 근처',
    message: isResuggest
      ? `${state.invitee.name}님에게 다른 시간을 다시 제안했어요`
      : `${state.invitee.name}님의 응답을 기다리고 있어요`,
    unread: 0,
    expanded: true,
    avatar: state.invitee.avatar,
    icon: 'cafe-outline',
    waiting: true,
    responseState: 'pending',
    alternateTime: undefined,
    alternateMessage: undefined,
    proposalCycle: nextProposalCycle,
    lastAction: isResuggest ? 'resuggest_sent' : 'initial_sent',
  };

  setState((prev) => ({
    ...prev,
    pendingThreads: [
      pendingThread,
      ...prev.pendingThreads.filter((thread) => thread.id !== pendingThread.id),
    ],
  }));

  return pendingThread;
}
