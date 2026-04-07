/**
 * ========================================
 * 이벤트 리스너 (Event Listener)
 * ========================================
 *
 * @OnEvent() 데코레이터로 특정 이벤트를 구독합니다.
 * 이벤트가 발행되면 해당 메서드가 자동으로 실행됩니다.
 *
 * @OnEvent 옵션:
 *   - async: true   → 비동기 실행 (발행자가 완료를 기다리지 않음)
 *   - prependListener: true → 리스너 우선순위 높임
 *   - suppressErrors: true  → 리스너 에러가 발행자에게 전파되지 않음
 *
 * 와일드카드 패턴:
 *   - @OnEvent('user.*')     → user.created, user.updated 등 모두 수신
 *   - @OnEvent('**')         → 모든 이벤트 수신
 */

import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

// 이벤트 페이로드 타입을 명시적으로 정의하면
// 발행자와 구독자 간의 계약이 명확해집니다
export class UserCreatedEvent {
  constructor(
    public readonly userId: number,
    public readonly email: string,
    public readonly name: string,
  ) {}
}

export class PostCreatedEvent {
  constructor(
    public readonly postId: number,
    public readonly title: string,
    public readonly authorId: number,
  ) {}
}

@Injectable()
export class NotificationListener {
  private readonly logger = new Logger(NotificationListener.name);

  /**
   * 사용자 생성 이벤트 리스너
   *
   * async: true → 이 리스너의 완료를 기다리지 않고
   * UsersService.create()가 즉시 응답을 반환합니다.
   * 이메일 발송이 느려도 API 응답 시간에 영향을 주지 않습니다.
   */
  @OnEvent('user.created', { async: true, suppressErrors: true })
  handleUserCreated(event: UserCreatedEvent) {
    this.logger.log(
      `[이벤트 수신] 새 사용자 가입: ${event.name} (${event.email})`,
    );

    // 프로덕션에서는 여기에:
    // - 환영 이메일 발송
    // - Slack 알림
    // - 가입 통계 업데이트
    // - CRM 연동
    // 등의 비즈니스 로직이 들어갑니다
  }

  /**
   * 게시글 생성 이벤트 리스너
   * 여러 이벤트에 대해 각각 리스너를 등록할 수 있습니다.
   */
  @OnEvent('post.created', { async: true, suppressErrors: true })
  handlePostCreated(event: PostCreatedEvent) {
    this.logger.log(
      `[이벤트 수신] 새 게시글: "${event.title}" (작성자 ID: ${event.authorId})`,
    );
  }

  /**
   * 와일드카드 리스너 — 모든 user 관련 이벤트를 수신합니다.
   * 감사 로그(audit log)나 분석(analytics) 용도로 유용합니다.
   *
   * [#25 수정] async: true + suppressErrors: true 추가
   * [#22 수정] PII(이메일 등)는 로그에 포함하지 않고 userId만 기록
   */
  @OnEvent('user.*', { async: true, suppressErrors: true })
  handleAllUserEvents(event: unknown) {
    // PII가 포함될 수 있으므로 식별자만 로깅합니다
    const safeInfo = event instanceof UserCreatedEvent
      ? `userId=${event.userId}`
      : 'unknown payload';
    this.logger.debug(`[감사 로그] user 이벤트 발생: ${safeInfo}`);
  }
}
