import type { Config, Driver } from 'driver.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tourStepsForRole } from '../domain/tourSteps';
import { isTourSessionActive, runDriverTour, stopActiveTour } from './runDriverTour';

function createFakeDriverFactory() {
  let capturedConfig: Config | undefined;
  let active = false;
  let activeIndex: number | undefined;
  const moveToCalls: number[] = [];

  const drv: Driver = {
    isActive: () => active,
    refresh: vi.fn(),
    drive: vi.fn((index = 0) => {
      active = true;
      activeIndex = index;
    }),
    setConfig: vi.fn(),
    setSteps: vi.fn(),
    getConfig: () => capturedConfig ?? {},
    getState: vi.fn(),
    getActiveIndex: () => activeIndex,
    isFirstStep: () => activeIndex === 0,
    isLastStep: () => activeIndex === (capturedConfig?.steps?.length ?? 0) - 1,
    getActiveStep: () => (activeIndex === undefined ? undefined : capturedConfig?.steps?.[activeIndex]),
    getActiveElement: vi.fn(),
    getPreviousElement: vi.fn(),
    getPreviousStep: vi.fn(),
    getNextStep: vi.fn(),
    moveNext: vi.fn(() => {
      if (activeIndex !== undefined) activeIndex += 1;
    }),
    movePrevious: vi.fn(() => {
      if (activeIndex !== undefined) activeIndex -= 1;
    }),
    moveTo: vi.fn((index: number) => {
      activeIndex = index;
      moveToCalls.push(index);
    }),
    hasNextStep: () => activeIndex !== undefined && activeIndex < (capturedConfig?.steps?.length ?? 0) - 1,
    hasPreviousStep: () => activeIndex !== undefined && activeIndex > 0,
    highlight: vi.fn(),
    updatePopover: vi.fn(),
    advance: vi.fn(),
    nudge: vi.fn(),
    destroy: vi.fn(() => {
      if (!active) return;
      active = false;
      capturedConfig?.onDestroyed?.(undefined, {} as never, {
        config: capturedConfig,
        state: {},
        driver: drv,
        index: activeIndex,
      });
    }),
  };

  const factory = (config?: Config) => {
    capturedConfig = config;
    return drv;
  };

  return {
    factory,
    drv,
    getConfig: () => capturedConfig!,
    moveToCalls,
  };
}

describe('runDriverTour', () => {
  afterEach(() => {
    stopActiveTour();
  });

  it('TC-863: điều hướng từng bước Tiếp/Quay lại, chống bấm đúp khi đang chuyển màn hình và gọi onFinish ở bước cuối', async () => {
    const fake = createFakeDriverFactory();
    const steps = tourStepsForRole('member');
    const visited: string[] = [];
    let releaseSecondStep!: () => void;
    const secondStepGate = new Promise<void>((resolve) => {
      releaseSecondStep = resolve;
    });

    const prepareStep = vi.fn(async (step: (typeof steps)[number]) => {
      visited.push(`${step.route}:${step.anchor ?? 'none'}`);
      if (step.route === 'member-profile') await secondStepGate;
      return { id: step.anchor ?? 'modal' } as unknown as Element;
    });
    const onFinish = vi.fn();

    await runDriverTour({
      steps,
      prepareStep,
      onFinish,
      loadDriver: async () => fake.factory,
    });

    expect(isTourSessionActive()).toBe(true);
    expect(visited).toEqual(['today:none']);

    const hookOpts = { config: fake.getConfig(), state: {}, driver: fake.drv, index: 0 };
    fake.getConfig().onNextClick?.(undefined, {} as never, hookOpts);
    await vi.waitFor(() => expect(fake.moveToCalls).toEqual([1]));

    // Bấm đúp khi bước member-profile đang chờ điều hướng + neo DOM.
    fake.getConfig().onNextClick?.(undefined, {} as never, { ...hookOpts, index: 1 });
    fake.getConfig().onNextClick?.(undefined, {} as never, { ...hookOpts, index: 1 });
    expect(prepareStep).toHaveBeenCalledTimes(3);
    releaseSecondStep();
    await vi.waitFor(() => expect(fake.moveToCalls).toEqual([1, 2]));

    // Quay lại bước 1.
    fake.getConfig().onPrevClick?.(undefined, {} as never, { ...hookOpts, index: 2 });
    await vi.waitFor(() => expect(fake.moveToCalls).toEqual([1, 2, 1]));

    // Bấm Bắt đầu dùng ở bước cuối gọi onFinish đúng 1 lần và đóng phiên tour.
    fake.getConfig().onDoneClick?.(undefined, {} as never, { ...hookOpts, index: 3 });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(isTourSessionActive()).toBe(false);
  });

  it('TC-865: đóng bằng Escape/overlay qua onDestroyStarted vẫn gọi onFinish đúng 1 lần', async () => {
    const fake = createFakeDriverFactory();
    const onFinish = vi.fn();

    await runDriverTour({
      steps: tourStepsForRole('member'),
      prepareStep: async () => null,
      onFinish,
      loadDriver: async () => fake.factory,
    });

    fake.getConfig().onDestroyStarted?.(undefined, {} as never, {
      config: fake.getConfig(),
      state: {},
      driver: fake.drv,
      index: 0,
      reason: 'escape',
    });

    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(isTourSessionActive()).toBe(false);
  });

  it('TC-864: tự hủy tour và KHÔNG gọi onFinish nếu điều hướng rơi ra /login hoặc /waiting', async () => {
    const fake = createFakeDriverFactory();
    const onFinish = vi.fn();
    let emitPath: ((pathname: string) => void) | undefined;

    await runDriverTour({
      steps: tourStepsForRole('owner'),
      prepareStep: async () => null,
      onFinish,
      subscribeLocation: (listener) => {
        emitPath = listener;
        return () => {
          emitPath = undefined;
        };
      },
      loadDriver: async () => fake.factory,
    });

    expect(isTourSessionActive()).toBe(true);
    emitPath?.('/login');

    expect(isTourSessionActive()).toBe(false);
    expect(onFinish).not.toHaveBeenCalled();
  });
});
