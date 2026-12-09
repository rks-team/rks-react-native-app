import { PlaceholderScreen } from '@/components/navigation/PlaceholderScreen';
import { Header } from '@/components/ui';

/** One-time investor verification: PAN + DOB, then e-sign (flows §7.2). Built in T3.3.4 / Phase 3 e-sign. */
export default function VerificationScreen() {
  return (
    <PlaceholderScreen
      title="Investor Verification"
      task="T3.3.4 and the e-sign phase"
      header={<Header title="Verification" back />}
    />
  );
}
