// Keep structured logs out of the test report. Observability tests set LOG_LEVEL
// themselves when they need to inspect log lines.
process.env.LOG_LEVEL = 'silent';
