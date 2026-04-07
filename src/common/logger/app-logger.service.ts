/**
 * ========================================
 * 커스텀 로거 (Custom Logger)
 * ========================================
 *
 * NestJS 내장 Logger를 확장하여 커스텀 로거를 만듭니다.
 * ConsoleLogger를 상속하면 NestJS의 기본 로그 형식을 유지하면서
 * 추가 기능(파일 저장, 외부 서비스 전송 등)을 넣을 수 있습니다.
 *
 * LoggerService 인터페이스:
 *   - log(message)    : 일반 정보 (INFO)
 *   - error(message)  : 에러 (ERROR)
 *   - warn(message)   : 경고 (WARN)
 *   - debug(message)  : 디버그 (DEBUG)
 *   - verbose(message): 상세 (VERBOSE)
 *
 * 프로덕션 적용 방법:
 *   1) main.ts에서 app.useLogger(new AppLoggerService())
 *   2) 또는 모듈에서 Provider로 등록하여 DI로 사용
 *
 * 프로덕션에서는 winston이나 pino 같은 전문 로거를
 * LoggerService로 래핑하여 사용하는 것이 일반적입니다.
 */

import { ConsoleLogger, Injectable, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.TRANSIENT }) // TRANSIENT: 주입받을 때마다 새 인스턴스 생성
export class AppLoggerService extends ConsoleLogger {
  /**
   * Scope 종류:
   *   - DEFAULT   : 싱글톤 (앱 전체에서 하나의 인스턴스)
   *   - REQUEST   : 요청마다 새 인스턴스 (요청별 컨텍스트 유지)
   *   - TRANSIENT : 주입받을 때마다 새 인스턴스 (각 서비스마다 독립 로거)
   *
   * 로거는 TRANSIENT가 적합합니다:
   *   - 각 서비스가 자신만의 context(클래스명)를 가진 로거를 가짐
   *   - new Logger(UsersService.name) 대신 DI로 주입받고 setContext() 호출
   */

  /**
   * error 로그를 오버라이드하여 추가 처리를 합니다.
   * 프로덕션에서는 여기에 Sentry, DataDog 등 외부 서비스 전송 로직을 추가합니다.
   */
  error(message: unknown, stack?: string, context?: string): void {
    // 프로덕션이라면 여기에 외부 에러 트래킹 서비스로 전송
    // 예: Sentry.captureException(message);

    super.error(message, stack, context);
  }

  /**
   * warn 로그 오버라이드
   * 특정 패턴의 경고를 필터링하거나 집계할 수 있습니다.
   */
  warn(message: unknown, context?: string): void {
    // 프로덕션: 경고 메트릭 카운터 증가 등
    super.warn(message, context);
  }
}
