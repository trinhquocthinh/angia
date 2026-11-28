import type { Config, DriveStep, Driver, HookOpts, PopoverDOM } from 'driver.js';
import { isTourAbortedPath } from '../application/resolveStepDestination';
import type { TourStep } from '../domain/tourSteps';

type DriverFactory = (config?: Config) => Driver;

export interface RunDriverTourOptions {
  steps: TourStep[];
  prepareStep: (step: TourStep, signal: AbortSignal) => Promise<Element | null>;
  onFinish: () => void;
  subscribeLocation?: (listener: (pathname: string) => void) => () => void;
  loadDriver?: () => Promise<DriverFactory>;
}

let activeTourActive = false;
let activeTourStop: (() => void) | null = null;

export function isTourSessionActive(): boolean {
  return activeTourActive;
}

export function stopActiveTour(): void {
  activeTourStop?.();
}

async function loadDefaultDriver(): Promise<DriverFactory> {
  const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')]);
  return driver;
}

function toDriveSteps(steps: TourStep[], resolved: Map<number, Element | null>): DriveStep[] {
  return steps.map((step, index) => ({
    element: () => resolved.get(index) as Element,
    popover: { title: step.title, description: step.body },
  }));
}

function attachSkipButton(popover: PopoverDOM, opts: HookOpts, onSkip: () => void): void {
  popover.footerButtons.querySelector('.angia-tour-skip-btn')?.remove();
  if (opts.driver.isLastStep()) return;
  const skipButton = document.createElement('button');
  skipButton.type = 'button';
  skipButton.className = 'angia-tour-skip-btn';
  skipButton.textContent = 'Bỏ qua';
  skipButton.addEventListener('click', () => {
    onSkip();
    opts.driver.destroy();
  });
  popover.footerButtons.prepend(skipButton);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface TourRuntime {
  steps: TourStep[];
  resolved: Map<number, Element | null>;
  prepareStep: RunDriverTourOptions['prepareStep'];
  controller: AbortController;
  getDriver: () => Driver | null;
  isStopped: () => boolean;
  finishOnce: () => void;
  cleanup: () => void;
}

function buildDriverConfig(runtime: TourRuntime): Config {
  let transitioning = false;
  const moveToStep = async (targetIndex: number) => {
    const drv = runtime.getDriver();
    if (transitioning || runtime.isStopped() || !drv) return;
    if (targetIndex < 0 || targetIndex >= runtime.steps.length) {
      runtime.finishOnce();
      drv.destroy();
      return;
    }
    transitioning = true;
    try {
      const element = await runtime.prepareStep(runtime.steps[targetIndex]!, runtime.controller.signal);
      if (runtime.isStopped() || !drv.isActive()) return;
      runtime.resolved.set(targetIndex, element);
      drv.moveTo(targetIndex);
    } finally {
      transitioning = false;
    }
  };

  return {
    steps: toDriveSteps(runtime.steps, runtime.resolved),
    showProgress: true,
    progressText: '{{current}} / {{total}}',
    showButtons: ['previous', 'next'],
    prevBtnText: 'Quay lại',
    nextBtnText: 'Tiếp',
    doneBtnText: 'Bắt đầu dùng',
    allowClose: true,
    allowKeyboardControl: true,
    animate: !prefersReducedMotion(),
    popoverClass: 'angia-tour-popover',
    onPopoverRender: (popover, opts) => attachSkipButton(popover, opts, runtime.finishOnce),
    onNextClick: (_el, _step, opts) => {
      void moveToStep((opts.driver.getActiveIndex() ?? 0) + 1);
    },
    onPrevClick: (_el, _step, opts) => {
      void moveToStep((opts.driver.getActiveIndex() ?? 0) - 1);
    },
    onDoneClick: (_el, _step, opts) => {
      if (transitioning) return;
      runtime.finishOnce();
      opts.driver.destroy();
    },
    onDestroyStarted: (_el, _step, opts) => {
      runtime.finishOnce();
      opts.driver.destroy();
    },
    onDestroyed: () => {
      runtime.finishOnce();
      runtime.cleanup();
    },
  };
}

function createLifecycle(onFinish: () => void, getDriver: () => Driver | null) {
  const controller = new AbortController();
  let unsubscribeLocation: (() => void) | undefined;
  let finished = false;
  let aborted = false;

  const cleanup = () => {
    controller.abort();
    unsubscribeLocation?.();
    unsubscribeLocation = undefined;
    activeTourActive = false;
    activeTourStop = null;
  };
  const finishOnce = () => {
    if (aborted || finished) return;
    finished = true;
    controller.abort();
    onFinish();
  };
  const abortTour = () => {
    if (aborted) return;
    aborted = true;
    cleanup();
    getDriver()?.destroy();
  };

  return {
    controller,
    cleanup,
    finishOnce,
    abortTour,
    isAborted: () => aborted,
    isStopped: () => aborted || finished,
    setUnsubscribe: (fn: (() => void) | undefined) => {
      unsubscribeLocation = fn;
    },
  };
}

export async function runDriverTour({
  steps,
  prepareStep,
  onFinish,
  subscribeLocation,
  loadDriver = loadDefaultDriver,
}: RunDriverTourOptions): Promise<() => void> {
  if (activeTourActive || steps.length === 0) return () => {};
  activeTourActive = true;

  const resolved = new Map<number, Element | null>();
  let drv: Driver | null = null;
  const lifecycle = createLifecycle(onFinish, () => drv);
  activeTourStop = lifecycle.abortTour;

  try {
    const createDriver = await loadDriver();
    if (lifecycle.isAborted()) return () => {};
    resolved.set(0, await prepareStep(steps[0]!, lifecycle.controller.signal));
    if (lifecycle.isAborted()) return () => {};
    drv = createDriver(
      buildDriverConfig({
        steps,
        resolved,
        prepareStep,
        controller: lifecycle.controller,
        getDriver: () => drv,
        isStopped: lifecycle.isStopped,
        finishOnce: lifecycle.finishOnce,
        cleanup: lifecycle.cleanup,
      }),
    );
    lifecycle.setUnsubscribe(
      subscribeLocation?.((pathname) => {
        if (isTourAbortedPath(pathname)) lifecycle.abortTour();
      }),
    );
    drv.drive(0);
    return lifecycle.abortTour;
  } catch (error) {
    lifecycle.cleanup();
    throw error;
  }
}
