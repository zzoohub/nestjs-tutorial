/**
 * ========================================
 * SSE - Server-Sent Events
 * ========================================
 *
 * SSE는 서버에서 클라이언트로 실시간 단방향 스트리밍을 제공합니다.
 * WebSocket과 달리 HTTP 프로토콜 위에서 동작하며, 구현이 더 간단합니다.
 *
 * SSE vs WebSocket:
 *   - SSE: 서버 → 클라이언트 단방향, HTTP 기반, 자동 재연결
 *   - WebSocket: 양방향, TCP 기반, 더 복잡하지만 유연
 *
 * @Sse() 데코레이터:
 *   - Observable<MessageEvent>를 반환하는 메서드에 사용
 *   - Content-Type: text/event-stream 헤더가 자동 설정됨
 *   - 클라이언트는 EventSource API로 수신
 *
 * 클라이언트 사용 예:
 *   const events = new EventSource('/api/users/events');
 *   events.onmessage = (event) => {
 *     const data = JSON.parse(event.data);
 *     console.log('새 이벤트:', data);
 *   };
 *
 * 프로덕션 활용:
 *   - 실시간 알림 피드
 *   - 대시보드 라이브 업데이트
 *   - 긴 작업의 진행 상황 스트리밍
 *   - 로그 실시간 테일링
 */

import { Controller, Sse, MessageEvent } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Observable, interval, map } from 'rxjs';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Users - SSE')
@Controller('users')
export class UsersSseController {
  /**
   * GET /api/users/events
   * 5초마다 서버 시간을 클라이언트로 스트리밍합니다.
   *
   * 프로덕션에서는 interval 대신 Subject를 사용하여
   * 실제 이벤트(사용자 가입, 상태 변경 등)를 푸시합니다.
   */
  @Sse('events')
  @Public()
  @ApiOperation({ summary: '실시간 이벤트 스트림 (SSE)' })
  events(): Observable<MessageEvent> {
    return interval(5_000).pipe(
      map(
        (seq): MessageEvent => ({
          data: {
            seq,
            timestamp: new Date().toISOString(),
            message: '서버에서 보내는 실시간 이벤트',
          },
          id: String(seq),        // 클라이언트 재연결 시 마지막 수신 ID
          type: 'user-activity',  // 이벤트 타입 (클라이언트에서 필터링 가능)
          retry: 10_000,          // 재연결 간격 (ms)
        }),
      ),
    );
  }
}
