/**
 * Retry Strategy Engine
 * Calculates the next retry delay based on the configured strategy
 */

const STRATEGIES = {
  FIXED: 'fixed',
  LINEAR: 'linear',
  EXPONENTIAL: 'exponential',
};

/**
 * @param {string} strategy - 'fixed' | 'linear' | 'exponential'
 * @param {number} attempt - Current attempt number (1-based)
 * @param {number} baseDelayMs - Base delay in milliseconds
 * @param {number} maxDelayMs - Maximum cap for delay
 * @returns {number} delay in milliseconds
 */
function calculateRetryDelay(strategy, attempt, baseDelayMs = 5000, maxDelayMs = 300000) {
  let delay;

  switch (strategy) {
    case STRATEGIES.FIXED:
      delay = baseDelayMs;
      break;

    case STRATEGIES.LINEAR:
      delay = baseDelayMs * attempt;
      break;

    case STRATEGIES.EXPONENTIAL:
      delay = baseDelayMs * Math.pow(2, attempt - 1);
      break;

    default:
      delay = baseDelayMs;
  }

  // Add jitter (±10%) to prevent thundering herd
  const jitter = delay * 0.1 * (Math.random() * 2 - 1);
  delay = Math.round(delay + jitter);

  return Math.min(delay, maxDelayMs);
}

/**
 * Get the ISO timestamp for the next retry
 */
function getNextRetryAt(strategy, attempt, baseDelayMs, maxDelayMs) {
  const delayMs = calculateRetryDelay(strategy, attempt, baseDelayMs, maxDelayMs);
  return new Date(Date.now() + delayMs).toISOString();
}

/**
 * Default retry policy
 */
const DEFAULT_RETRY_POLICY = {
  maxRetries: 3,
  strategy: STRATEGIES.EXPONENTIAL,
  baseDelayMs: 5000,
  maxDelayMs: 300000,
};

module.exports = {
  calculateRetryDelay,
  getNextRetryAt,
  STRATEGIES,
  DEFAULT_RETRY_POLICY,
};
