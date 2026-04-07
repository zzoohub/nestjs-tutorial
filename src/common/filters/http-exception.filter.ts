/**
 * ========================================
 * 예외 필터 (Exception Filter)
 * ========================================
 *
 * 애플리케이션에서 발생하는 예외를 잡아서 일관된 에러 응답으로 변환합니다.
 * 처리되지 않은 예외가 클라이언트에 스택 트레이스를 노출하는 것을 방지합니다.
 *
 * NestJS 내장 예외 클래스:
 *   - BadRequestException (400)
 *   - UnauthorizedException (401)
 *   - ForbiddenException (403)
 *   - NotFoundException (404)
 *   - ConflictException (409)
 *   - InternalServerErrorException (500)
 *
 * @Catch() 데코레이터:
 *   - @Catch(HttpException) → HTTP 예외만 처리
 *   - @Catch() → 모든 예외 처리 (프로덕션에서 권장)
 */

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch() // 모든 예외를 잡습니다
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    // ArgumentsHost로 현재 실행 컨텍스트에 접근합니다
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // HttpException이면 해당 상태 코드, 아니면 500
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // 에러 메시지 추출
    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : '서버 내부 오류가 발생했습니다';

    // 서버 에러는 로그에 상세 정보 기록 (클라이언트에는 노출하지 않음)
    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} ${status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    // 일관된 에러 응답 형식
    response.status(status).json({
      success: false,
      error: {
        statusCode: status,
        message: typeof message === 'string' ? message : (message as Record<string, unknown>).message ?? message,
        path: request.url,
        timestamp: new Date().toISOString(),
      },
    });
  }
}
