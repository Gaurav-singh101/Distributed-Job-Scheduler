const { calculateRetryDelay } = require('../src/utils/retryStrategy');

describe('Retry Strategy Calculations', () => {
  const baseDelay = 1000;
  const maxDelay = 10000;

  test('Fixed delay returns base delay within jitter margin', () => {
    const delay = calculateRetryDelay('fixed', 1, baseDelay, maxDelay);
    // Allow for 10% jitter
    expect(delay).toBeGreaterThanOrEqual(900);
    expect(delay).toBeLessThanOrEqual(1100);
  });

  test('Linear delay increments based on attempt number', () => {
    const delayAttempt1 = calculateRetryDelay('linear', 1, baseDelay, maxDelay);
    const delayAttempt3 = calculateRetryDelay('linear', 3, baseDelay, maxDelay);

    expect(delayAttempt1).toBeGreaterThanOrEqual(900);
    expect(delayAttempt1).toBeLessThanOrEqual(1100);

    expect(delayAttempt3).toBeGreaterThanOrEqual(2700);
    expect(delayAttempt3).toBeLessThanOrEqual(3300);
  });

  test('Exponential delay multiplies base delay exponentially', () => {
    const delayAttempt1 = calculateRetryDelay('exponential', 1, baseDelay, maxDelay);
    const delayAttempt3 = calculateRetryDelay('exponential', 3, baseDelay, maxDelay);

    // 2^0 * 1000 = 1000
    expect(delayAttempt1).toBeGreaterThanOrEqual(900);
    expect(delayAttempt1).toBeLessThanOrEqual(1100);

    // 2^2 * 1000 = 4000
    expect(delayAttempt3).toBeGreaterThanOrEqual(3600);
    expect(delayAttempt3).toBeLessThanOrEqual(4400);
  });

  test('Delay is capped at maximum delay constraint', () => {
    // Large attempt should hit limit
    const delay = calculateRetryDelay('exponential', 20, baseDelay, maxDelay);
    expect(delay).toBeLessThanOrEqual(maxDelay);
  });
});
