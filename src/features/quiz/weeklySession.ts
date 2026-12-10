import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Weekly quiz in progress, saved after every answer (flows §10.2): the quiz never pauses, and if
 * the app is killed the saved answers are submitted on reopen (the rest count as unanswered).
 */
export type WeeklyAnswer = { questionIndex: number; selectedOption: number | null; timeTakenSeconds: number };

export type WeeklySession = {
  userId: string;
  quizId: string;
  answers: WeeklyAnswer[];
  /** Index into the quiz's questions of the question on screen. */
  current: number;
  /** Wall-clock start of the current question (Date.now), so backgrounding still counts. */
  questionStartedAt: number;
};

const KEY = 'rks.weeklyQuiz.v1';

export async function loadWeeklySession(): Promise<WeeklySession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as WeeklySession) : null;
  } catch {
    return null;
  }
}

export async function saveWeeklySession(s: WeeklySession) {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

export async function clearWeeklySession() {
  await AsyncStorage.removeItem(KEY);
}
