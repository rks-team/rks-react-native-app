import { useMutation } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { UploadFile } from '@/api/client';
import { adminApi, type CallFields } from '@/api/endpoints';
import { toApiError } from '@/api/errors';
import {
  Button,
  Card,
  ConfirmDialog,
  Header,
  Icon,
  Label,
  Screen,
  Text,
  TextInput,
  toast,
} from '@/components/ui';
import { AdminOnly } from '@/components/navigation/Guards';
import { cachedAdminCall, invalidateAdminCalls } from '@/features/admin/adminCache';
import { FormNotice } from '@/features/auth/AuthScaffold';
import { useTheme } from '@/theme';

const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const EXT = /\.(jpe?g|png|gif|pdf|docx?)$/i;

type Picked = UploadFile & { size?: number };

/**
 * T4.4 / T4.5 Post, reply to, or edit a call (flows §12.2).
 * `?replyTo=<id>` → reply (type MESSAGE); `?id=<id>` → edit; `?kind=message` → new message with
 * files (client request 2026-12-16); none → new call.
 */
export default function CallFormScreen() {
  return (
    <AdminOnly>
      <CallForm />
    </AdminOnly>
  );
}

function CallForm() {
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ id?: string; replyTo?: string; kind?: string }>();
  const editing = params.id ? cachedAdminCall(params.id) : undefined;
  const parent = params.replyTo ? cachedAdminCall(params.replyTo) : undefined;
  const newMessage = !editing && !params.replyTo && params.kind === 'message';
  const isMessage = newMessage || !!params.replyTo || editing?.type === 'MESSAGE';
  const mode = editing ? 'edit' : params.replyTo ? 'reply' : newMessage ? 'message' : 'new';

  const [title, setTitle] = useState(editing?.title ?? '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [rationale, setRationale] = useState(editing?.rationale ?? '');
  const [comments, setComments] = useState(editing?.additionalComments ?? '');
  const [files, setFiles] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<{ title?: string; price?: string; files?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState(0);

  const save = useMutation({
    mutationFn: () => {
      const fields: CallFields = isMessage
        ? { type: 'MESSAGE', title: title.trim() || captionFromFiles(files), price: 0 }
        : {
            type: 'CALL',
            title: title.trim(),
            price: Number(price),
            rationale: rationale.trim(),
            additionalComments: comments.trim(),
          };
      if (params.replyTo) fields.replyTo = params.replyTo;
      setProgress(0);
      return editing
        ? adminApi.updateCall(params.id!, fields, files, setProgress)
        : adminApi.createCall(fields, files, setProgress);
    },
    onSuccess: () => {
      setConfirming(false);
      invalidateAdminCalls();
      toast.success(
        mode === 'edit'
          ? 'Changes saved.'
          : mode === 'reply'
            ? 'Reply sent.'
            : mode === 'message'
              ? 'Message sent.'
              : 'Call published.',
      );
      router.back();
    },
    onError: (e) => {
      setConfirming(false);
      const err = toApiError(e);
      // With files attached, a dropped connection or 413 almost always means the upload was too
      // big for the server, not that the phone is offline (client request 2026-12-16).
      const uploadFailed = files.length > 0 && (err.isNetwork || err.status === 413);
      setFormError(
        uploadFailed
          ? 'The attachment could not be uploaded. It may be too large: keep each file under 10 MB, or try a smaller file.'
          : err.message,
      );
    },
  });

  async function pick() {
    const r = await DocumentPicker.getDocumentAsync({
      type: TYPES,
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const next = [...files];
    const problems: string[] = [];
    for (const a of r.assets) {
      if (next.length >= MAX_FILES) {
        problems.push(`Up to ${MAX_FILES} files.`);
        break;
      }
      if (!EXT.test(a.name)) problems.push(`${a.name}: use JPG, PNG, GIF, PDF or Word.`);
      else if ((a.size ?? 0) > MAX_BYTES) problems.push(`${a.name} is over 10 MB.`);
      else
        next.push({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/octet-stream', size: a.size });
    }
    setFiles(next);
    setErrors((e) => ({ ...e, files: problems[0] }));
  }

  function submit() {
    const p = Number(price);
    const e = {
      title: title.trim()
        ? undefined
        : mode === 'message'
          ? files.length
            ? undefined
            : 'Write a message or add a file.'
          : isMessage
            ? 'Write the message.'
            : 'Enter the title or scrip.',
      price:
        isMessage || (price.trim() !== '' && Number.isFinite(p) && p >= 0)
          ? undefined
          : 'Enter a price (0 for free).',
    };
    setErrors((x) => ({ ...x, ...e }));
    setFormError(null);
    if (e.title || e.price) return;
    if (mode === 'edit') save.mutate();
    else setConfirming(true);
  }

  const heading =
    mode === 'edit'
      ? isMessage
        ? editing?.replyTo
          ? 'Edit Reply'
          : 'Edit Message'
        : 'Edit Call'
      : mode === 'reply'
        ? 'Reply'
        : mode === 'message'
          ? 'Send Message'
          : 'Post Call';
  if (params.id && !editing) {
    return (
      <Screen edges={['bottom']} header={<Header title={heading} back />}>
        <Text color="muted">This call is no longer loaded. Go back and open it again from the feed.</Text>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']} header={<Header title={heading} back />} contentStyle={{ gap: spacing.lg }}>
      {parent ? (
        <Card style={{ gap: spacing.xxs }}>
          <Label>Replying to</Label>
          <Text numberOfLines={2}>{parent.title}</Text>
        </Card>
      ) : null}
      <Card style={{ gap: spacing.md }}>
        <TextInput
          label={isMessage ? 'Message' : 'Title / scrip'}
          hint={mode === 'message' ? 'Optional when a file is attached.' : undefined}
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setErrors((x) => ({ ...x, title: undefined }));
          }}
          error={errors.title}
          // Title is multi-line too (client request 2026-12-16).
          multiline
          style={{ minHeight: isMessage ? 96 : 64, textAlignVertical: 'top' }}
        />
        {!isMessage ? (
          <>
            <TextInput
              label="Price"
              prefix="₹"
              hint="Before GST. 0 makes the call free."
              value={price}
              onChangeText={(t) => {
                setPrice(t.replace(/[^\d.]/g, ''));
                setErrors((x) => ({ ...x, price: undefined }));
              }}
              error={errors.price}
              keyboardType="decimal-pad"
            />
            <TextInput
              label="Rationale"
              value={rationale}
              onChangeText={setRationale}
              multiline
              style={{ minHeight: 96, textAlignVertical: 'top' }}
            />
            <TextInput
              label="Additional comments"
              value={comments}
              onChangeText={setComments}
              multiline
              style={{ minHeight: 64, textAlignVertical: 'top' }}
            />
          </>
        ) : null}
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Label>Attachments</Label>
        {editing?.attachments.length ? (
          <Text variant="small" color="muted">
            {editing.attachments.length} attached now. Adding files replaces all of them.
          </Text>
        ) : null}
        {files.map((f, i) => (
          <View key={f.uri} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon name="document-attach-outline" size={18} color="primary" />
            <Text style={{ flex: 1 }} numberOfLines={1}>
              {f.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${f.name}`}
              hitSlop={8}
              onPress={() => setFiles(files.filter((_, j) => j !== i))}
            >
              <Icon name="close-circle" size={20} color="muted" />
            </Pressable>
          </View>
        ))}
        {errors.files ? (
          <Text variant="small" color="error">
            {errors.files}
          </Text>
        ) : null}
        {files.length < MAX_FILES ? (
          <Button title="Add Files" icon="attach" variant="secondary" size="sm" onPress={() => void pick()} />
        ) : null}
        <Text variant="small" color="muted">
          Up to 5 files, 10 MB each: JPG, PNG, GIF, PDF, Word.
        </Text>
      </Card>

      {formError ? <FormNotice message={formError} /> : null}
      <Button
        title={
          mode === 'edit'
            ? 'Save Changes'
            : mode === 'reply'
              ? 'Send Reply'
              : mode === 'message'
                ? 'Send'
                : 'Publish'
        }
        fullWidth
        loading={save.isPending}
        onPress={submit}
      />
      {save.isPending && files.length ? (
        <Text variant="small" color="muted" align="center">
          Uploading {Math.round(progress * 100)}%
        </Text>
      ) : null}

      <ConfirmDialog
        visible={confirming}
        title={
          mode === 'reply'
            ? 'Send this reply?'
            : mode === 'message'
              ? 'Send this message?'
              : 'Publish this call?'
        }
        message="This notifies all users."
        confirmLabel={mode === 'reply' || mode === 'message' ? 'Send' : 'Publish'}
        loading={save.isPending}
        onConfirm={() => save.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

/** The backend needs a title: a file-only message is titled by its file name(s). */
function captionFromFiles(files: { name: string }[]): string {
  const first = files[0]?.name.replace(/\.[^.]+$/, '') ?? '';
  return files.length > 1 ? `${first} + ${files.length - 1} more` : first;
}
