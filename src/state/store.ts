import { create } from 'zustand';
import { Game, Question, Pick } from '@/src/types';

// User state slice
interface UserState {
  coins: number;
  streak: number;
  bestStreak: number;
  updateCoins: (delta: number) => void;
}

// Game state slice
interface GameState {
  games: Game[];
  currentGameId?: string;
  joinGame: (gameId: string) => void;
  setGames: (games: Game[]) => void;
  updateGameStatus: (gameId: string, status: 'live' | 'upcoming' | 'final') => void;
}

// Questions state slice
interface QuestionState {
  questionsByGame: Record<string, Question[]>;
  questionVersion: number;
  activeQuestionId: string | null;
  setQuestions: (gameId: string, questions: Question[]) => void;
  addQuestion: (gameId: string, question: Question) => void;
  lockQuestion: (gameId: string, questionId: string) => void;
  resolveQuestion: (gameId: string, questionId: string, correctOptionId: string) => void;
  incrementQuestionVersion: () => void;
  setActiveQuestionId: (questionId: string | null) => void;
}

// Picks state slice
interface PickState {
  picksByGame: Record<string, Pick[]>;
  submitPick: (questionId: string, optionId: string, wager: number) => void;
}

// Combined app state
interface AppState extends UserState, GameState, QuestionState, PickState {
  // Legacy action (to be removed after refactoring)
  mockResolve: (questionId: string, correctOptionId: string) => void;
}

export const useStore = create<AppState>((set, get) => ({
  // User state
  coins: 500,
  streak: 0,
  bestStreak: 0,

  // Game state
  games: [],
  currentGameId: undefined,

  // Question state
  questionsByGame: {},
  questionVersion: 0,
  activeQuestionId: null,

  // Pick state
  picksByGame: {},

  // User actions
  updateCoins: (delta) => {
    set((state) => ({ coins: Math.max(0, state.coins + delta) }));
  },

  // Game actions
  joinGame: (gameId) => {
    set({ currentGameId: gameId });
  },

  setGames: (games) => {
    set({ games });
  },

  updateGameStatus: (gameId, status) => {
    set((state) => ({
      games: state.games.map((game) =>
        game.id === gameId ? { ...game, status } : game
      ),
    }));
  },

  // Question actions
  setQuestions: (gameId, questions) => {
    set((state) => ({
      questionsByGame: {
        ...state.questionsByGame,
        [gameId]: questions,
      },
    }));
  },

  addQuestion: (gameId, question) => {
    set((state) => {
      const currentQuestions = state.questionsByGame[gameId] || [];
      // Avoid duplicates
      if (currentQuestions.some(q => q.id === question.id)) {
        return state;
      }

      return {
        questionsByGame: {
          ...state.questionsByGame,
          [gameId]: [...currentQuestions, question],
        },
        // Also increment the question version to trigger navigation
        questionVersion: state.questionVersion + 1,
        // Set the active question ID
        activeQuestionId: question.id
      };
    });
  },

  lockQuestion: (gameId, questionId) => {
    set((state) => {
      const currentQuestions = state.questionsByGame[gameId] || [];
      const updatedQuestions = currentQuestions.map(q =>
        q.id === questionId
          ? { ...q, status: 'locked' as const }
          : q
      );

      return {
        questionsByGame: {
          ...state.questionsByGame,
          [gameId]: updatedQuestions,
        },
      };
    });
  },

  resolveQuestion: (gameId, questionId, correctOptionId) => {
    set((state) => {
      const currentQuestions = state.questionsByGame[gameId] || [];

      // Check if the question exists in the store
      const questionExists = currentQuestions.some(q => q.id === questionId);
      if (!questionExists) {
        console.warn(`resolveQuestion: Question ${questionId} not found in game ${gameId}`);
        return state; // Return unchanged state if question not found
      }

      const updatedQuestions = currentQuestions.map(q =>
        q.id === questionId
          ? { ...q, status: 'resolved' as const, correctOptionId }
          : q
      );

      // Process picks for this question
      const picks = state.picksByGame[gameId] || [];
      
      // Only process picks if the user has actually made picks for this question
      const hasPickForQuestion = picks.some(pick => pick.questionId === questionId);
      
      const updatedPicks = picks.map((pick) => {
        if (pick.questionId === questionId) {
          const isCorrect = pick.optionId === correctOptionId;
          const coinDelta = isCorrect ? pick.wager * 2 : -pick.wager;
          return {
            ...pick,
            outcome: isCorrect ? 'win' as const : 'loss' as const,
            coinDelta,
          };
        }
        return pick;
      });

      // Calculate total coin delta - only if there are picks for this question
      const totalDelta = hasPickForQuestion 
        ? updatedPicks
            .filter((p) => p.questionId === questionId)
            .reduce((sum, p) => sum + (p.coinDelta || 0), 0)
        : 0;

      // Update streak - only if there's a pick for this question
      const lastPick = updatedPicks.find((p) => p.questionId === questionId);
      
      // If there's no pick, don't reset the streak - just keep the current one
      // Only update streak if there was actually a pick
      const newStreak = hasPickForQuestion
        ? (lastPick?.outcome === 'win' ? state.streak + 1 : 0)
        : state.streak;

      return {
        questionsByGame: {
          ...state.questionsByGame,
          [gameId]: updatedQuestions,
        },
        picksByGame: {
          ...state.picksByGame,
          [gameId]: updatedPicks,
        },
        coins: state.coins + totalDelta,
        streak: newStreak,
        bestStreak: Math.max(state.bestStreak, newStreak),
        // Clear the active question ID if it's the one being resolved
        ...(state.activeQuestionId === questionId ? { activeQuestionId: null } : {}),
      };
    });
  },

  incrementQuestionVersion: () => {
    set((state) => ({
      questionVersion: state.questionVersion + 1,
    }));
  },

  setActiveQuestionId: (questionId) => {
    set({ activeQuestionId: questionId });
  },

  // Pick actions
  submitPick: (questionId, optionId, wager) => {
    const state = get();
    const gameId = state.currentGameId;
    if (!gameId) return;

    const pick: Pick = {
      id: `pick-${Date.now()}`,
      questionId,
      optionId,
      wager,
      timestamp: Date.now(),
    };

    set({
      picksByGame: {
        ...state.picksByGame,
        [gameId]: [...(state.picksByGame[gameId] || []), pick],
      },
    });
  },

  // Legacy actions (to be refactored)
  mockResolve: (questionId, correctOptionId) => {
    const state = get();
    const gameId = state.currentGameId;
    if (!gameId) return;

    // Use the new resolveQuestion action
    get().resolveQuestion(gameId, questionId, correctOptionId);
  },
}));
