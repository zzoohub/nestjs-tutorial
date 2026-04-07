/**
 * ========================================
 * 헬스 체크 컨트롤러
 * ========================================
 *
 * HealthCheckService.check()에 HealthIndicator 배열을 전달합니다.
 * 모든 Indicator가 통과하면 200, 하나라도 실패하면 503 Service Unavailable.
 *
 * 응답 예시 (정상):
 * {
 *   "status": "ok",
 *   "info": { "database": { "status": "up" }, "memory": { "status": "up" } },
 *   "details": { ... }
 * }
 *
 * 응답 예시 (비정상):
 * {
 *   "status": "error",
 *   "error": { "database": { "status": "down", "message": "..." } },
 *   "details": { ... }
 * }
 */

import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  HealthCheckService,
  HealthCheck,
  TypeOrmHealthIndicator,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
  ) {}

  /**
   * GET /api/health
   * 기본 헬스 체크 - DB 연결 + 메모리 상태 확인
   */
  @Get()
  @Public()
  @HealthCheck()
  @ApiOperation({ summary: '서비스 상태 확인' })
  check() {
    return this.health.check([
      // DB 연결 상태 (ping 쿼리 실행)
      () => this.db.pingCheck('database'),

      // 힙 메모리가 300MB를 초과하면 unhealthy
      // 프로덕션 환경에 맞게 임계값 조정
      () => this.memory.checkHeap('memory_heap', 300 * 1024 * 1024),

      // RSS 메모리가 500MB를 초과하면 unhealthy
      () => this.memory.checkRSS('memory_rss', 500 * 1024 * 1024),
    ]);
  }
}
