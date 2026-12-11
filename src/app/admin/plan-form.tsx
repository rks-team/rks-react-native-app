import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { adminApi, queryKeys } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import type { Duration, Plan, PlanCoupon, Pricing } from '@/api/types';
import {
  Button,
  Card,
  ErrorState,
  Header,
  IconButton,
  Label,
  Screen,
  SkeletonCard,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { useTheme } from '@/theme';

const DURATIONS: { key: Duration; label: string }[] = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'halfYearly', label: 'Half-yearly' },
  { key: 'yearly', label: 'Yearly' },
];

type PriceText = Record<Duration, string>;
type CouponDraft = { code: string; prices: PriceText };

const toText = (p?: Pricing | null): PriceText => ({
  monthly: p?.monthly != null ? String(p.monthly) : '',
  quarterly: p?.quarterly != null ? String(p.quarterly) : '',
  halfYearly: p?.halfYearly != null ? String(p.halfYearly) : '',
  yearly: p?.yearly != null ? String(p.yearly) : '',
});
const toPricing = (t: PriceText): Pricing => ({
  monthly: t.monthly ? Number(t.monthly) : null,
  quarterly: t.quarterly ? Number(t.quarterly) : null,
  halfYearly: t.halfYearly ? Number(t.halfYearly) : null,
  yearly: t.yearly ? Number(t.yearly) : null,
});
const digits = (v: string) => v.replace(/[^\d.]/g, '');

/** T4.8 / T4.9 Create or edit a plan (flows §12.3). `?name=<planName>` edits. */
export default function PlanFormScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const plan = useQuery({
    queryKey: queryKeys.adminPlan(name ?? ''),
    queryFn: () => adminApi.planByName(name!),
    enabled: !!name,
  });
  const title = name ? 'Edit Plan' : 'Create Plan';
  let body;
  if (!name) body = <PlanForm />;
  else if (plan.isPending) body = <SkeletonCard />;
  else if (plan.isError) body = <ErrorState onAction={() => void plan.refetch()} />;
  else body = <PlanForm plan={plan.data} />;
  return (
    <AdminOnly>
      <Screen edges={['bottom']} header={<Header title={title} back />}>
        {body}
      </Screen>
    </AdminOnly>
  );
}

function PlanForm({ plan }: { plan?: Plan }) {
  const { spacing } = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState(plan?.name ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [prices, setPrices] = useState<PriceText>(toText(plan?.pricing));
  const [coupons, setCoupons] = useState<CouponDraft[]>(
    (plan?.coupons ?? []).map((c: PlanCoupon) => ({ code: c.code, prices: toText(c.pricing) })),
  );
  const [errors, setErrors] = useState<{
    name?: string;
    description?: string;
    prices?: string;
    coupons?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const offered = DURATIONS.filter((d) => prices[d.key]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        description: description.trim(),
        pricing: toPricing(prices),
        coupons: coupons.map((c) => ({ code: c.code.trim().toUpperCase(), pricing: toPricing(c.prices) })),
      };
      return plan ? adminApi.updatePlan(plan._id, body) : adminApi.createPlan(body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.plans });
      void qc.invalidateQueries({ queryKey: ['admin', 'plan'] });
      toast.success(plan ? 'Plan updated.' : 'Plan created.');
      router.back();
    },
    onError: (e) => {
      const err = toApiError(e);
      if (/name/i.test(err.message)) setErrors({ name: err.message });
      else setFormError(err.message);
    },
  });

  function submit() {
    const codes = coupons.map((c) => c.code.trim().toUpperCase());
    const e = {
      name: name.trim() ? undefined : 'Enter the plan name.',
      description: description.trim() ? undefined : 'Enter a short description.',
      prices: offered.length ? undefined : 'Set at least one price.',
      coupons: codes.some((c) => !c)
        ? 'Every coupon needs a code.'
        : new Set(codes).size !== codes.length
          ? 'Coupon codes must be different.'
          : undefined,
    };
    setErrors(e);
    setFormError(null);
    if (e.name || e.description || e.prices || e.coupons) return;
    save.mutate();
  }

  const renamed = plan && name.trim() && name.trim() !== plan.name;

  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={{ gap: spacing.md }}>
        <TextInput
          label="Plan name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            setErrors((x) => ({ ...x, name: undefined }));
          }}
          error={errors.name}
        />
        {renamed ? (
          <Text variant="small" color="error">
            Existing members and chat stay under the old name “{plan.name}”.
          </Text>
        ) : null}
        <TextInput
          label="Description"
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            setErrors((x) => ({ ...x, description: undefined }));
          }}
          error={errors.description}
          multiline
          style={{ minHeight: 96, textAlignVertical: 'top' }}
        />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Label>Prices (₹, before GST)</Label>
        <Text variant="small" color="muted">
          Leave a duration empty to not offer it.
        </Text>
        {DURATIONS.map((d) => (
          <TextInput
            key={d.key}
            label={d.label}
            prefix="₹"
            value={prices[d.key]}
            keyboardType="decimal-pad"
            onChangeText={(t) => {
              setPrices({ ...prices, [d.key]: digits(t) });
              setErrors((x) => ({ ...x, prices: undefined }));
            }}
          />
        ))}
        {errors.prices ? (
          <Text variant="small" color="error">
            {errors.prices}
          </Text>
        ) : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Label>Coupons</Label>
        {coupons.map((c, i) => (
          <Card key={i} style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInput
                  label="Code"
                  value={c.code}
                  autoCapitalize="characters"
                  onChangeText={(t) => {
                    const next = [...coupons];
                    next[i] = { ...c, code: t.toUpperCase().replace(/\s/g, '') };
                    setCoupons(next);
                    setErrors((x) => ({ ...x, coupons: undefined }));
                  }}
                />
              </View>
              <IconButton
                icon="trash-outline"
                accessibilityLabel={`Remove coupon ${c.code}`}
                size={44}
                onPress={() => setCoupons(coupons.filter((_, j) => j !== i))}
              />
            </View>
            {offered.length ? (
              offered.map((d) => (
                <TextInput
                  key={d.key}
                  label={`${d.label} price with coupon`}
                  prefix="₹"
                  value={c.prices[d.key]}
                  keyboardType="decimal-pad"
                  onChangeText={(t) => {
                    const next = [...coupons];
                    next[i] = { ...c, prices: { ...c.prices, [d.key]: digits(t) } };
                    setCoupons(next);
                  }}
                />
              ))
            ) : (
              <Text variant="small" color="muted">
                Set the plan prices first.
              </Text>
            )}
          </Card>
        ))}
        {errors.coupons ? (
          <Text variant="small" color="error">
            {errors.coupons}
          </Text>
        ) : null}
        <Button
          title="Add Coupon"
          icon="add"
          variant="secondary"
          size="sm"
          onPress={() => setCoupons([...coupons, { code: '', prices: toText(null) }])}
        />
      </View>

      {formError ? <FormNotice message={formError} /> : null}
      <Button
        title={plan ? 'Save Plan' : 'Create Plan'}
        fullWidth
        loading={save.isPending}
        onPress={submit}
      />
    </View>
  );
}
