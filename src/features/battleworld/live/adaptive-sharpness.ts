const SLOWEST_FRAME_SECONDS = 1 / 38;
const SOFTEST_SHARPNESS = 0.5;
const SHARPNESS_STEP = 0.125;

const PAGE_LOAD_SECONDS = 1;
const MEASURING_SECONDS = 0.6;
const FIRST_WAIT_SECONDS = 5;

const MOMENTS_PER_PART = 0.15;

type Change =
  | { kind: 'none' }
  | { kind: 'softer'; previousSharpness: number; previousFrameTime: number }
  | { kind: 'sharper' };

export function createAdaptiveSharpness() {
  let sharpness = 1;
  let lastChange: Change = { kind: 'none' };
  let partStartedAt = 0;

  let secondsUntilMeasuring = PAGE_LOAD_SECONDS;
  let secondsUntilSharpening = 0;
  let nextWaitSeconds = FIRST_WAIT_SECONDS;

  let measuredSeconds = 0;
  let measuredFrames = 0;

  const startNewPart = (moment: number) => {
    partStartedAt = moment;
    lastChange = { kind: 'none' };
    secondsUntilMeasuring = Math.min(secondsUntilMeasuring, PAGE_LOAD_SECONDS);
    secondsUntilSharpening = 0;
    nextWaitSeconds = FIRST_WAIT_SECONDS;
  };

  const soften = (frameTime: number) => {
    const wasTooSharp = lastChange.kind === 'sharper';
    if (wasTooSharp) nextWaitSeconds *= 2;
    secondsUntilSharpening = nextWaitSeconds;
    lastChange = {
      kind: 'softer',
      previousSharpness: sharpness,
      previousFrameTime: frameTime,
    };
    const fastEnough = (sharpness * SLOWEST_FRAME_SECONDS) / frameTime;
    const wholeSteps = Math.floor(fastEnough / SHARPNESS_STEP) * SHARPNESS_STEP;
    sharpness = Math.max(SOFTEST_SHARPNESS, wholeSteps);
  };

  const handleSlowFrames = (frameTime: number) => {
    if (lastChange.kind === 'softer') {
      const change = Math.abs(frameTime / lastChange.previousFrameTime - 1);
      const softeningMadeNoDifference = change < 0.05;
      if (softeningMadeNoDifference) {
        sharpness = lastChange.previousSharpness;
        lastChange = { kind: 'none' };
        secondsUntilMeasuring = nextWaitSeconds;
        nextWaitSeconds *= 2;
        return;
      }
    }
    if (sharpness > SOFTEST_SHARPNESS) soften(frameTime);
  };

  const handleFastFrames = (frameTime: number) => {
    const sharper = sharpness + SHARPNESS_STEP;
    const expectedFrameTime = (frameTime * sharper) / sharpness;
    const canSharpen =
      sharpness < 1 && secondsUntilSharpening <= 0 && expectedFrameTime < SLOWEST_FRAME_SECONDS;

    if (canSharpen) {
      sharpness = sharper;
      lastChange = { kind: 'sharper' };
    } else {
      lastChange = { kind: 'none' };
    }
  };

  return {
    current: () => sharpness,
    measure(seconds: number, moment: number) {
      const isStandingStill = seconds === 0;
      if (isStandingStill) return;

      if (Math.abs(moment - partStartedAt) > MOMENTS_PER_PART) startNewPart(moment);
      secondsUntilSharpening -= seconds;

      if (secondsUntilMeasuring > 0) {
        secondsUntilMeasuring -= seconds;
        return;
      }

      measuredSeconds += seconds;
      measuredFrames += 1;
      if (measuredSeconds < MEASURING_SECONDS) return;

      const frameTime = measuredSeconds / measuredFrames;
      measuredSeconds = 0;
      measuredFrames = 0;
      if (frameTime > SLOWEST_FRAME_SECONDS) handleSlowFrames(frameTime);
      else handleFastFrames(frameTime);
    },
  };
}
