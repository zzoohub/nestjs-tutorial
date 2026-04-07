/**
 * ========================================
 * 인터셉터 (Interceptor) - 로깅
 * ========================================
 *
 * 인터셉터는 컨트롤러 실행 전/후에 추가 로직을 실행합니다.
 * RxJS Observable을 사용하여 응답 스트림을 변환할 수 있습니다.
 *
 * 실행 순서: 미들웨어 → Guard → [Interceptor 전] → Pipe → Controller → [Interceptor 후]
 *
 * 인터셉터 vs 미들웨어:
 *   - 미들웨어: 요청만 가로챔 (req → next)
 *   - 인터셉터: 요청과 응답 모두 가로챔 (req → handler → res)
 *   - 인터셉터는 next.handle()의 Observable로 응답을 변환할 수 있음
 *
 * 주요 용도:
 *   - 응답 시간 측정
 *   - 응답 데이터 변환/래핑
 *   - 캐싱
 *   - 에러 매핑
 */

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Interceptor');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const handler = context.getHandler().name;
    const controller = context.getClass().name;

    this.logger.debug(
      `→ ${method} ${url} → ${controller}.${handler}()`,
    );

    const now = Date.now();

    // next.handle()은 실제 컨트롤러 메서드를 실행합니다
    // pipe(tap(...))으로 응답 후에 추가 작업을 할 수 있습니다
    return next.handle().pipe(
      tap(() => {
        this.logger.debug(
          `← ${method} ${url} ← ${Date.now() - now}ms`,
        );
      }),
    );
  }
}
