import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { UseFormReturn } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { RegistrationAgreement } from './RegistrationAgreement';

type Values = { ageConfirmed: boolean; legalAgreed: boolean };

function createFormMock(ageError?: string) {
  const registerCalls: Array<{ name: string; options?: Record<string, unknown> | undefined }> = [];
  const setError = vi.fn();
  const clearErrors = vi.fn();
  const form = {
    formState: {
      errors: ageError ? { ageConfirmed: { type: 'required', message: ageError } } : {},
    },
    register: vi.fn((name: string, options?: Record<string, unknown>) => {
      registerCalls.push({ name, options });
      return {
        name,
        onChange: vi.fn(async (event: unknown) => {
          const handler = options?.onChange as ((e: unknown) => unknown) | undefined;
          return handler?.(event);
        }),
        onBlur: vi.fn(),
        ref: vi.fn(),
      };
    }),
    setError,
    clearErrors,
  } as unknown as UseFormReturn<Values>;
  return { form, registerCalls, setError, clearErrors };
}

describe('Xác nhận 18 tuổi và điều khoản khi đăng ký', () => {
  it('TC-739 / BR-066: ô 18+ bắt buộc, gắn lỗi client khi invalid và xóa lỗi khi người dùng tick lại', () => {
    const { form, registerCalls, setError, clearErrors } = createFormMock();
    const element = RegistrationAgreement({ form, legal: null });
    const checkboxes = React.Children.toArray(element.props.children) as React.ReactElement<
      Record<string, unknown>
    >[];
    const ageCheckbox = checkboxes[0]!;

    expect(ageCheckbox.props.required).toBe(true);
    const ageReg = registerCalls.find((call) => call.name === 'ageConfirmed');
    expect(ageReg?.options?.required).toBe('Vui lòng xác nhận bạn trên 18 tuổi.');

    (ageCheckbox.props.onInvalid as (() => void) | undefined)?.();
    expect(setError).toHaveBeenCalledWith('ageConfirmed', {
      type: 'required',
      message: 'Vui lòng xác nhận bạn trên 18 tuổi.',
    });

    (ageCheckbox.props.onChange as ((event: { target: { checked: boolean } }) => void) | undefined)?.({
      target: { checked: true },
    });
    expect(clearErrors).toHaveBeenCalledWith('ageConfirmed');

    const withError = createFormMock('Vui lòng xác nhận bạn trên 18 tuổi.');
    const html = renderToStaticMarkup(<RegistrationAgreement form={withError.form} legal={null} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Vui lòng xác nhận bạn trên 18 tuổi.');
    expect(html).toContain('aria-invalid="true"');
  });
});
