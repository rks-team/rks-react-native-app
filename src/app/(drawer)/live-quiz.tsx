import { SafeAreaView } from 'react-native-safe-area-context';

import { LiveQuiz } from '@/features/quiz/LiveQuiz';
import { useTheme } from '@/theme';

export default function LiveQuizScreen() {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background, paddingTop: spacing.sm }}
    >
      <LiveQuiz />
    </SafeAreaView>
  );
}
