import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  readingFormSchema,
  toApproveRequest,
  toReadingFormValues,
  type ReadingFormValues,
} from '../../application/readingForm';
import type { ApproveDocumentRequest, DeviceReadingPayload } from '../../application/reviewPorts';
import type { ReviewRequestError } from '../../application/ReviewRequestError';
import { OutOfRangeConfirm } from './OutOfRangeConfirm';
import { ReadingField } from './ReadingField';
import { ReadingKindPicker } from './ReadingKindPicker';
import { ReadingValueFields } from './ReadingValueFields';
import { ReviewSectionTitle } from './ReviewSectionTitle';
import { ReviewSubmitBar } from './ReviewSubmitBar';

type ReadingFormProps = {
  payload: DeviceReadingPayload | null;
  /** Nhập tay (SPEC-011): form trống, không nhắc tới dữ liệu AI. */
  manual?: boolean;
  /** Có ảnh gốc đi kèm (ở /review/:id là true, nhập tay không ảnh tại /profiles/:id/manual là false). */
  hasImage?: boolean;
  defaultGlucoseUnit?: 'mmol/L' | 'mg/dL' | '';
  pending: boolean;
  error: ReviewRequestError | null;
  onSubmit: (request: ApproveDocumentRequest) => void;
};

function ReadingDateFields({
  form,
  manual,
  hasPayloadDate,
}: {
  form: ReturnType<typeof useForm<ReadingFormValues>>;
  manual: boolean;
  hasPayloadDate: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ReadingField
        id="measuredAt"
        label="Ngày đo *"
        type="date"
        error={form.formState.errors.measuredAt?.message}
        hint={
          manual || hasPayloadDate ? undefined : 'Chưa tự động nhận diện được ngày, vui lòng nhập theo máy.'
        }
        {...form.register('measuredAt')}
      />
      <ReadingField id="measuredTime" label="Giờ đo" type="time" {...form.register('measuredTime')} />
    </div>
  );
}

function ReadingFormAlerts({
  outOfRange,
  confirmed,
  hasImage,
  otherError,
  onConfirm,
}: {
  outOfRange: string[];
  confirmed: boolean;
  hasImage: boolean;
  otherError: string | null;
  onConfirm: (value: boolean) => void;
}) {
  return (
    <>
      {outOfRange.length > 0 && (
        <OutOfRangeConfirm
          fields={outOfRange}
          confirmed={confirmed}
          hasImage={hasImage}
          onConfirm={onConfirm}
        />
      )}
      {otherError && (
        <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-body text-danger">
          {otherError}
        </p>
      )}
    </>
  );
}

// SPEC-010: form đối soát điền sẵn từ AI; người duyệt sửa rồi "Lưu vào sổ" (Enter cũng lưu).
export function ReadingForm({
  payload,
  manual = false,
  hasImage = true,
  defaultGlucoseUnit = '',
  pending,
  error,
  onSubmit,
}: ReadingFormProps) {
  const rememberedUnit = !hasImage ? defaultGlucoseUnit : '';
  const form = useForm<ReadingFormValues>({
    resolver: zodResolver(readingFormSchema),
    defaultValues: toReadingFormValues(payload, {
      prefillNow: !hasImage,
      defaultGlucoseUnit: rememberedUnit,
    }),
    mode: 'onTouched',
  });
  const [kind, glucoseUnit] = useWatch({ control: form.control, name: ['kind', 'glucoseUnit'] });
  const showRememberedUnitHint =
    Boolean(rememberedUnit) && !payload?.glucoseUnit && glucoseUnit === rememberedUnit;
  const [confirmed, setConfirmed] = useState(false);
  const outOfRange = error?.code === 'ERR_OUT_OF_RANGE_UNCONFIRMED' ? error.fields : [];
  const otherError = error && outOfRange.length === 0 ? error.message : null;
  const submit = form.handleSubmit((values) => onSubmit(toApproveRequest(values, confirmed)));
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <section className="doc-bento-card flex flex-col gap-5 rounded-3xl p-5 lg:p-6">
        <ReviewSectionTitle title="Thông tin trên máy đo" />
        <ReadingDateFields form={form} manual={manual} hasPayloadDate={Boolean(payload?.measuredAt)} />
        <ReadingKindPicker register={form.register('kind')} />
        <ReadingValueFields
          kind={kind}
          register={form.register}
          errors={form.formState.errors}
          flagged={outOfRange}
          defaultGlucoseUnit={form.getValues('glucoseUnit')}
          rememberedUnitHint={showRememberedUnitHint}
        />
        {payload === null && !manual && (
          <p className="text-caption text-text-secondary">
            Chưa có dữ liệu tự động nhận diện, vui lòng nhập theo ảnh.
          </p>
        )}
      </section>
      <ReadingFormAlerts
        outOfRange={outOfRange}
        confirmed={confirmed}
        hasImage={hasImage}
        otherError={otherError}
        onConfirm={setConfirmed}
      />
      <ReviewSubmitBar pending={pending} disabled={outOfRange.length > 0 && !confirmed} />
    </form>
  );
}
