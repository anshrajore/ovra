class MetricsCollector {
  private totalExecutions = 0;
  private failedExecutions = 0;
  private latenciesMs: number[] = [];
  private activeQueueDepth = 0;

  public recordExecution(durationMs: number, failed: boolean): void {
    this.totalExecutions += 1;
    if (failed) this.failedExecutions += 1;
    this.latenciesMs.push(durationMs);
    if (this.latenciesMs.length > 500) this.latenciesMs.shift();
  }

  public setQueueDepth(depth: number): void {
    this.activeQueueDepth = depth;
  }

  public snapshot() {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const p95 = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.95)] : 0;
    const failureRate =
      this.totalExecutions > 0 ? this.failedExecutions / this.totalExecutions : 0;
    return {
      totalExecutions: this.totalExecutions,
      failedExecutions: this.failedExecutions,
      failureRate: Number(failureRate.toFixed(4)),
      p95LatencyMs: p95,
      queueDepth: this.activeQueueDepth,
    };
  }
}

export const ovraMetrics = new MetricsCollector();
