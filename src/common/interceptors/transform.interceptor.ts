/**
 * ========================================
 * 인터셉터 (Interceptor) - 응답 변환
 * ========================================
 *
 * 모든 API 응답을 일관된 형식으로 래핑합니다.
 *
 * 변환 전: { id: 1, name: "John" }
 * 변환 후: { success: true, data: { id: 1, name: "John" }, timestamp: "..." }
 *
 * 프로덕션에서 일관된 응답 포맷은 프론트엔드 개발을 크게 편하게 만듭니다.
 */

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    // map 연산자로 컨트롤러의 반환값을 변환합니다
    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
