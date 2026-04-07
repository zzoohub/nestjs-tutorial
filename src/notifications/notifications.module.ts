/**
 * ========================================
 * 이벤트 기반 모듈 (Event-Driven Architecture)
 * ========================================
 *
 * @nestjs/event-emitter를 사용하여 모듈 간 느슨한 결합을 구현합니다.
 *
 * 이벤트 기반 아키텍처의 장점:
 *   - 발행자(Publisher)와 구독자(Subscriber)가 서로를 몰라도 됨
 *   - 모듈 간 순환 의존성 방지
 *   - 하나의 이벤트에 여러 리스너 등록 가능
 *   - 비동기 처리로 응답 시간 개선
 *
 * 예시 흐름:
 *   UsersService.create()에서 'user.created' 이벤트 발행
 *     → NotificationListener가 이벤트를 수신
 *     → 환영 이메일 발송 (비동기)
 *
 * 프로덕션에서는:
 *   - 이메일 발송, 알림, 감사 로그 등에 활용
 *   - 실패 시 재시도가 필요하면 Bull Queue와 조합
 *   - 마이크로서비스 간 통신에는 @nestjs/microservices 사용
 */

import { Module } from '@nestjs/common';
import { NotificationListener } from './listeners/notification.listener';

@Module({
  providers: [NotificationListener],
})
export class NotificationsModule {}
