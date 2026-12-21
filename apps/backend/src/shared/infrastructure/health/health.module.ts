import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';

/** `GET /health` and `GET /ready`, for the load balancer. */
@Module({
  // On SIGTERM `/ready` answers 503 for 2 s, so traffic stops first.
  imports: [TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 2000 })],
  controllers: [HealthController],
})
export class HealthModule {}
