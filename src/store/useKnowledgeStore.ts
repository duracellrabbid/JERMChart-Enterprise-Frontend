/**
 * Volatile in-memory Zustand store for Single-Trust Scoped Hybrid Retrieval.
 * Never writes to localStorage or sessionStorage; wiped immediately on logout/reset.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (no complex regex).
 */

import { create } from 'zustand';
import * as knowledgeApi from '../services/knowledgeApi';
import type {
  AgentTurn,
  CitationTarget,
  KbAskRequest,
  KbAskResponse,
  KnowledgeScope,
  RetrievalHit,
  ScopedSearchRequest,
  SynthesisProvider,
} from '../types/knowledge';

export interface ScopeSessionState {
  query: string;
  hasSearched: boolean;
  hits: RetrievalHit[];
  turns: AgentTurn[];
  isAsking: boolean;
  providerPreference: SynthesisProvider;
  egressMode: string;
  includeSuperseded: boolean;
  documentFamily: string | null;
  activeCitation: CitationTarget | null;
  isSearching: boolean;
  error: string | null;
}

export const DEFAULT_SCOPE_SESSION: ScopeSessionState = {
  query: '',
  hasSearched: false,
  hits: [],
  turns: [],
  isAsking: false,
  providerPreference: 'ollama',
  egressMode: 'zero_egress_local',
  includeSuperseded: false,
  documentFamily: null,
  activeCitation: null,
  isSearching: false,
  error: null,
};

function getSessionForScope(
  sessions: Record<string, ScopeSessionState>,
  scopeKey: string
): ScopeSessionState {
  return sessions[scopeKey] ?? DEFAULT_SCOPE_SESSION;
}

function patchScopeSession(
  sessions: Record<string, ScopeSessionState>,
  scopeKey: string,
  patch: Partial<ScopeSessionState>
): Record<string, ScopeSessionState> {
  const current = getSessionForScope(sessions, scopeKey);
  return {
    ...sessions,
    [scopeKey]: {
      ...current,
      ...patch,
    },
  };
}

function toScopeKey(scope: KnowledgeScope): string {
  return scope.kind === 'TRUST' ? scope.trustId : 'ORG_REFERENCE';
}

function resolveMergedEgressMode(trustMode?: string, refMode?: string): string {
  if (trustMode && trustMode !== 'zero_egress_local') {
    return trustMode;
  }
  if (refMode && refMode !== 'zero_egress_local') {
    return refMode;
  }
  return trustMode || refMode || 'zero_egress_local';
}

async function executeScopedSearch(
  scope: KnowledgeScope,
  payload: ScopedSearchRequest
): Promise<{ hits: RetrievalHit[]; egressMode: string }> {
  if (scope.kind === 'ORG_REFERENCE') {
    const response = await knowledgeApi.searchOrgReferenceCorpus(payload);
    return {
      hits: response.hits,
      egressMode: response.egress_mode || 'zero_egress_local',
    };
  }

  const [trustRes, refRes] = await Promise.all([
    knowledgeApi.searchTrustCorpus(scope.trustId, payload),
    knowledgeApi.searchOrgReferenceCorpus(payload),
  ]);

  const refHits = refRes?.hits ?? [];
  const mergedHits = [...trustRes.hits, ...refHits].sort(
    (a, b) => b.relevance_score - a.relevance_score
  );
  return {
    hits: mergedHits,
    egressMode: resolveMergedEgressMode(trustRes.egress_mode, refRes?.egress_mode),
  };
}

function extractErrorMessage(err: unknown, fallback = 'Knowledge search failed'): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

let turnSequence = 0;
let searchSeqCounter = 0;
const latestSearchSeqByScope = new Map<string, number>();

function createTurnId(): string {
  turnSequence += 1;
  return `turn_${Date.now()}_${turnSequence}`;
}

async function executeScopedAsk(
  scope: KnowledgeScope,
  payload: KbAskRequest
): Promise<KbAskResponse> {
  if (scope.kind === 'TRUST') {
    return knowledgeApi.askTrustCorpus(scope.trustId, payload);
  }
  return knowledgeApi.askOrgReferenceCorpus(payload);
}

function resolveAskEgressMode(response: KbAskResponse): string {
  if (response.egress_mode) {
    return response.egress_mode;
  }
  return response.provider_used === 'gemini' ? 'external_llm_gemini' : 'zero_egress_local';
}

function buildAgentTurn(question: string, response: KbAskResponse): AgentTurn {
  return {
    id: createTurnId(),
    question,
    answerText: response.answer_text,
    insufficientEvidence: response.insufficient_evidence,
    claims: response.claims,
    citations: response.citations,
    providerUsed: response.provider_used,
    egressMode: resolveAskEgressMode(response),
    toolTraces: [],
    tier2Proposals: [],
  };
}

function updateTurnProposals(
  turn: AgentTurn,
  turnId: string,
  proposalId: string,
  decision: 'approved' | 'rejected'
): AgentTurn {
  if (turn.id !== turnId) {
    return turn;
  }
  return {
    ...turn,
    tier2Proposals: turn.tier2Proposals.map((proposal) =>
      proposal.id === proposalId ? { ...proposal, status: decision } : proposal
    ),
  };
}

export interface KnowledgeStoreState {
  activeScopeKey: string;
  lockedScopeKey: string | null;
  pendingResearchScope: string | null;
  sessions: Record<string, ScopeSessionState>;

  setScope: (scopeKey: string, locked?: boolean) => void;
  setIncludeSuperseded: (val: boolean) => void;
  setDocumentFamily: (val: string | null) => void;
  setProviderPreference: (provider: SynthesisProvider) => void;
  search: (queryText: string, scope: KnowledgeScope) => Promise<RetrievalHit[]>;
  ask: (
    question: string,
    scope: KnowledgeScope,
    provider?: SynthesisProvider
  ) => Promise<AgentTurn | null>;
  resolveTier2Proposal: (
    turnId: string,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ) => void;
  selectCitation: (citation: CitationTarget | null) => void;
  setPendingResearchScope: (scopeKey: string | null) => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  activeScopeKey: 'ORG_REFERENCE',
  lockedScopeKey: null as string | null,
  pendingResearchScope: null as string | null,
  sessions: {} as Record<string, ScopeSessionState>,
};

export function selectActiveSession(state: KnowledgeStoreState): ScopeSessionState {
  return getSessionForScope(state.sessions, state.activeScopeKey);
}

function resolveNextLockedScope(
  currentLocked: string | null,
  scopeKey: string,
  locked?: boolean
): string | null {
  if (locked === undefined) {
    return currentLocked;
  }
  return locked ? scopeKey : null;
}

export const useKnowledgeStore = create<KnowledgeStoreState>((set, get) => ({
  ...initialState,

  setScope: (scopeKey, locked) =>
    set((state) => ({
      activeScopeKey: scopeKey,
      lockedScopeKey: resolveNextLockedScope(state.lockedScopeKey, scopeKey, locked),
      sessions: patchScopeSession(state.sessions, scopeKey, {}),
    })),

  setIncludeSuperseded: (val) =>
    set((state) => ({
      sessions: patchScopeSession(state.sessions, state.activeScopeKey, {
        includeSuperseded: val,
      }),
    })),

  setDocumentFamily: (val) =>
    set((state) => ({
      sessions: patchScopeSession(state.sessions, state.activeScopeKey, {
        documentFamily: val || null,
      }),
    })),

  setProviderPreference: (provider) =>
    set((state) => ({
      sessions: patchScopeSession(state.sessions, state.activeScopeKey, {
        providerPreference: provider,
      }),
    })),

  resolveTier2Proposal: (turnId, proposalId, decision) =>
    set((state) => {
      const current = getSessionForScope(state.sessions, state.activeScopeKey);
      return {
        sessions: patchScopeSession(state.sessions, state.activeScopeKey, {
          turns: current.turns.map((turn) =>
            updateTurnProposals(turn, turnId, proposalId, decision)
          ),
        }),
      };
    }),

  selectCitation: (citation) =>
    set((state) => ({
      sessions: patchScopeSession(state.sessions, state.activeScopeKey, {
        activeCitation: citation,
      }),
    })),

  setPendingResearchScope: (scopeKey) => set({ pendingResearchScope: scopeKey }),

  clearError: () =>
    set((state) => ({
      sessions: patchScopeSession(state.sessions, state.activeScopeKey, { error: null }),
    })),

  search: async (queryText, scope) => {
    const scopeKey = toScopeKey(scope);
    const lockedKey = get().lockedScopeKey;
    if (lockedKey && lockedKey !== scopeKey) {
      set((state) => ({
        sessions: patchScopeSession(state.sessions, lockedKey, {
          error: 'Cross-trust search is blocked while locked to the active chart Trust.',
        }),
      }));
      return [];
    }

    const trimmed = queryText.trim();
    if (!trimmed) {
      set((state) => ({
        activeScopeKey: scopeKey,
        sessions: patchScopeSession(state.sessions, scopeKey, {
          error: 'Please enter a search query.',
        }),
      }));
      return [];
    }

    const current = getSessionForScope(get().sessions, scopeKey);
    const requestPayload: ScopedSearchRequest = {
      query: trimmed,
      include_superseded: current.includeSuperseded,
      document_family: current.documentFamily,
    };

    searchSeqCounter += 1;
    const requestId = searchSeqCounter;
    latestSearchSeqByScope.set(scopeKey, requestId);

    set((state) => ({
      activeScopeKey: scopeKey,
      sessions: patchScopeSession(state.sessions, scopeKey, {
        query: trimmed,
        isSearching: true,
        error: null,
        activeCitation: null,
      }),
    }));

    try {
      const { hits, egressMode } = await executeScopedSearch(scope, requestPayload);
      if (latestSearchSeqByScope.get(scopeKey) !== requestId) {
        return [];
      }
      set((state) => ({
        sessions: patchScopeSession(state.sessions, scopeKey, {
          hits,
          hasSearched: true,
          egressMode,
          isSearching: false,
        }),
      }));
      return hits;
    } catch (err) {
      if (latestSearchSeqByScope.get(scopeKey) !== requestId) {
        return [];
      }
      set((state) => ({
        sessions: patchScopeSession(state.sessions, scopeKey, {
          isSearching: false,
          hasSearched: true,
          error: extractErrorMessage(err),
        }),
      }));
      return [];
    }
  },

  ask: async (question, scope, provider) => {
    const scopeKey = toScopeKey(scope);
    const lockedKey = get().lockedScopeKey;
    if (lockedKey && lockedKey !== scopeKey) {
      set((state) => ({
        sessions: patchScopeSession(state.sessions, lockedKey, {
          error: 'Cross-trust Q&A is blocked while locked to the active chart Trust.',
        }),
      }));
      return null;
    }

    const trimmed = question.trim();
    if (!trimmed) {
      set((state) => ({
        activeScopeKey: scopeKey,
        sessions: patchScopeSession(state.sessions, scopeKey, {
          error: 'Please enter a question.',
        }),
      }));
      return null;
    }

    const current = getSessionForScope(get().sessions, scopeKey);
    const selectedProvider = provider ?? current.providerPreference;
    const requestPayload: KbAskRequest = {
      question: trimmed,
      include_superseded: current.includeSuperseded,
      document_family: current.documentFamily,
      provider: selectedProvider,
    };

    set((state) => ({
      activeScopeKey: scopeKey,
      sessions: patchScopeSession(state.sessions, scopeKey, {
        isAsking: true,
        error: null,
      }),
    }));

    try {
      const response = await executeScopedAsk(scope, requestPayload);
      const turn = buildAgentTurn(trimmed, response);
      set((state) => {
        const latest = getSessionForScope(state.sessions, scopeKey);
        return {
          sessions: patchScopeSession(state.sessions, scopeKey, {
            turns: [...latest.turns, turn],
            egressMode: turn.egressMode,
            isAsking: false,
          }),
        };
      });
      return turn;
    } catch (err) {
      set((state) => ({
        sessions: patchScopeSession(state.sessions, scopeKey, {
          isAsking: false,
          error: extractErrorMessage(err, 'Knowledge Q&A failed'),
        }),
      }));
      return null;
    }
  },

  reset: () => {
    latestSearchSeqByScope.clear();
    set({ ...initialState, sessions: {} });
  },
}));
