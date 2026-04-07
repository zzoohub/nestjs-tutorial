/**
 * ========================================
 * 헬스 체크 모듈 (@nestjs/terminus)
 * ========================================
 *
 * 애플리케이션의 상태를 모니터링하는 엔드포인트를 제공합니다.
 * 로드밸런서, K8s, Docker 등에서 서비스 상태를 확인할 때 사용합니다.
 *
 * Terminus가 제공하는 Health Indicator:
 *   - TypeOrmHealthIndicator : DB 연결 상태
 *   - HttpHealthIndicator    : 외부 HTTP 서비스 상태
 *   - MemoryHealthIndicator  : 메모리 사용량
 *   - DiskHealthIndicator    : 디스크 사용량
 *   - MicroserviceHealthIndicator : 마이크로서비스 연결
 *
 * K8s에서의 활용:
 *   - livenessProbe  → /api/health       (서버가 살아있는지)
 *   - readinessProbe → /api/health/ready  (요청을 받을 준비가 됐는지)
 */

import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}
