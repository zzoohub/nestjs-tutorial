/**
 * ========================================
 * 스케줄링 (@nestjs/schedule)
 * ========================================
 *
 * 주기적으로 실행되는 작업을 데코레이터로 선언합니다.
 *
 * @Cron(expression)  : cron 표현식으로 스케줄 지정
 * @Interval(ms)      : 밀리초 간격으로 반복 실행
 * @Timeout(ms)       : 앱 시작 후 한 번만 실행 (지연 실행)
 *
 * Cron 표현식 (6자리):
 *   ┌──── 초 (0-59)
 *   │ ┌── 분 (0-59)
 *   │ │ ┌ 시 (0-23)
 *   │ │ │ ┌ 일 (1-31)
 *   │ │ │ │ ┌ 월 (1-12)
 *   │ │ │ │ │ ┌ 요일 (0-7, 0=일)
 *   * * * * * *
 *
 * NestJS가 제공하는 Cron 상수 (CronExpression):
 *   - EVERY_MINUTE, EVERY_HOUR, EVERY_DAY_AT_MIDNIGHT 등
 *
 * 프로덕션 주의사항:
 *   - 멀티 인스턴스 환경에서는 중복 실행 방지 필요 (분산 락)
 *   - 긴 작업은 Queue(Bull)로 분리하는 것이 안전
 *   - 실패 시 알림 + 재시도 전략 필수
 */

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression, Interval, Timeout } from '@nestjs/schedule';
import { UsersService } from './users.service';

@Injectable()
export class UsersScheduler {
  private readonly logger = new Logger(UsersScheduler.name);

  constructor(private readonly usersService: UsersService) {}

  /**
   * 매일 자정에 비활성 사용자 정리
   * 프로덕션에서는 soft delete + 30일 후 hard delete 패턴이 일반적
   */
  // [프로덕션 경고] 수평 확장(다중 인스턴스) 환경에서는 이 크론잡이 인스턴스 수만큼 중복 실행된다.
  // 중복 실행을 막으려면 Redlock(분산 락)이나 leader election을 사용해야 한다.
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, {
    name: 'cleanupInactiveUsers',
    timeZone: 'Asia/Seoul',
  })
  async handleCleanupInactiveUsers() {
    this.logger.log('비활성 사용자 정리 작업 시작...');

    try {
      // 주의: 실제 프로덕션에서는 findAll()로 전체를 메모리에 로드하지 않고
      // WHERE isActive = false 조건의 COUNT/DELETE 쿼리를 직접 실행해야 한다.
      // 여기서는 교육용으로 서비스 메서드를 재사용하는 패턴을 보여준다.
      const result = await this.usersService.findAll(1, 1000);
      const inactiveCount = result.data.filter((u) => !u.isActive).length;
      this.logger.log(`비활성 사용자 ${inactiveCount}명 확인 완료`);
    } catch (error) {
      this.logger.error('비활성 사용자 정리 실패', (error as Error).stack);
      // 프로덕션: Slack/PagerDuty 알림 전송
    }
  }

  /**
   * 30초마다 실행되는 헬스 체크 로그
   * 모니터링 대시보드에서 서비스 생존 여부를 확인할 때 사용
   */
  @Interval('heartbeat', 30_000)
  handleHeartbeat() {
    this.logger.debug('서비스 하트비트 OK');
  }

  /**
   * 앱 시작 5초 후 한 번만 실행
   * 초기 데이터 로드, 캐시 워밍업 등에 활용
   */
  @Timeout('startup-task', 5_000)
  handleStartupTask() {
    this.logger.log('스타트업 작업 완료: 캐시 워밍업');
  }
}
