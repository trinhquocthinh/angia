type OnboardingStepId = 'create-family' | 'add-member' | 'link-account' | 'first-prescription';

export interface OnboardingChecklistInput {
  hasFamily: boolean;
  profilesCount: number;
  hasLinkedMember: boolean;
  linkSkipped: boolean;
  hasMedicationData: boolean;
}

export interface OnboardingChecklistStep {
  id: OnboardingStepId;
  order: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  done: boolean;
  optional?: boolean;
}

export interface OnboardingChecklistState {
  steps: OnboardingChecklistStep[];
  completedCount: number;
  totalCount: number;
  activeStepId: OnboardingStepId | null;
  allDone: boolean;
}

// Quy trình khởi đầu 4 bước: Tạo gia đình -> Thêm thành viên -> Liên kết tài khoản -> Tạo đơn thuốc đầu tiên.
export function buildOnboardingSteps(input: OnboardingChecklistInput): OnboardingChecklistState {
  const steps: OnboardingChecklistStep[] = [
    {
      id: 'create-family',
      order: 1,
      title: 'Tạo gia đình',
      description: 'Lập sổ tay chăm sóc sức khỏe riêng cho nhà bạn.',
      done: input.hasFamily,
    },
    {
      id: 'add-member',
      order: 2,
      title: 'Thêm thành viên',
      description: 'Tạo hồ sơ cho người thân cần theo dõi thuốc và sức khỏe.',
      done: input.profilesCount > 0,
    },
    {
      id: 'link-account',
      order: 3,
      title: 'Liên kết tài khoản (Tùy chọn khi dùng trên điện thoại khác)',
      description:
        'Gửi link hoặc mã QR để người thân tự xem thuốc trên máy riêng, hoặc bỏ qua nếu bạn quản lý hộ.',
      done: input.hasLinkedMember || input.linkSkipped,
      optional: true,
    },
    {
      id: 'first-prescription',
      order: 4,
      title: 'Tạo đơn thuốc đầu tiên',
      description: 'Chụp ảnh đơn thuốc hoặc nhập tay để bật mục Liều trong tuần và nhắc uống thuốc.',
      done: input.hasMedicationData,
    },
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const activeStepId = steps.find((step) => !step.done)?.id ?? null;
  return {
    steps,
    completedCount,
    totalCount: steps.length,
    activeStepId,
    allDone: completedCount === steps.length,
  };
}
